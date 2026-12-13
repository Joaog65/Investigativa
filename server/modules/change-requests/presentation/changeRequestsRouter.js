import express from 'express';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { requireAuth, requireAdmin } from '../../../auth.js';
import { db, logAudit } from '../../../db.js';
import { uploadDirectory, uploadErrorHandler } from '../../../helpers.js';
import { DATA_ROUTES, targetFor } from '../domain/operations.js';
import { createRequest, findRequest, listRequests, snapshotFor } from '../infrastructure/changeRequestRepository.js';
import { reviewChange, ReviewError } from '../application/reviewChange.js';

const pendingDirectory = path.resolve(uploadDirectory, '..', 'pending-uploads');
fs.mkdirSync(pendingDirectory, { recursive: true });

const pendingUpload = multer({
  storage: multer.diskStorage({
    destination: (_, __, callback) => callback(null, pendingDirectory),
    filename: (_, file, callback) =>
      callback(null, `${Date.now()}-${crypto.randomBytes(12).toString('hex')}${path.extname(file.originalname).toLowerCase() || '.png'}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 15 },
  fileFilter: (_, file, callback) =>
    callback(['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)
      ? null : new Error('Tipo de arquivo não suportado. Use JPG, PNG ou WEBP.'),
    true),
});

function findOperation(routers, method, urlPath) {
  for (const [prefix, router] of Object.entries(routers)) {
    if (!(urlPath === prefix || urlPath.startsWith(`${prefix}/`))) continue;
    const relative = urlPath.slice(prefix.length) || '/';
    for (const layer of router.stack) {
      if (!layer.route?.methods[method] || !layer.match(relative)) continue;
      const params = { ...layer.params };
      const route = layer.route.path;
      return { key: `${method.toUpperCase()} ${prefix}${route}`, route, params, prefix, layer };
    }
  }
  return null;
}

function fileParser(operation) {
  const { route } = operation;
  if (route.endsWith('/logo')) return pendingUpload.single('logo');
  if (route.endsWith('/photo')) return pendingUpload.single('photo');
  if (route.endsWith('/photos')) return pendingUpload.array('files', 15);
  if (route.endsWith('/attachments')) return pendingUpload.array('files', 15);
  return null;
}

function fileDetails(request) {
  return (request.files || (request.file ? [request.file] : [])).map((file) => ({
    filename: file.filename, fieldname: file.fieldname, mimetype: file.mimetype, size: file.size,
    originalname: file.originalname,
  }));
}

function cleanupFiles(files) {
  for (const file of files) fs.rmSync(path.join(pendingDirectory, file.filename), { force: true });
}

export function createChangeRequests(routers) {
  const operations = new Map();
  for (const [prefix, router] of Object.entries(routers)) {
    if (!DATA_ROUTES[prefix]) throw new Error(`Módulo não permitido: ${prefix}`);
    for (const layer of router.stack) {
      if (!layer.route) continue;
      for (const method of ['post', 'put', 'patch', 'delete']) {
        if (!layer.route.methods[method]) continue;
        const key = `${method.toUpperCase()} ${prefix}${layer.route.path}`;
        const handler = [...layer.route.stack].reverse().find((part) => part.handle.length <= 2)?.handle;
        if (!handler) throw new Error(`Rota sem caso de uso: ${key}`);
        operations.set(key, {
          pendingDirectory,
          apply: async (request, reviewer, change, files) => {
            const invocation = Object.create(request);
            invocation.user = reviewer;
            invocation.params = change.params;
            invocation.body = change.payload;
            invocation.file = files.length === 1 && files[0].fieldname !== 'files' ? files[0] : undefined;
            invocation.files = files[0]?.fieldname === 'files' ? files : undefined;
            let outcome;
            const response = {
              statusCode: 200,
              status(code) { this.statusCode = code; return this; },
              json(value) {
                if (this.statusCode >= 400) {
                  throw new ReviewError(this.statusCode, value?.message || 'Falha na validação da alteração.');
                }
                outcome = value;
                return this;
              },
            };
            // express-async-errors espera um callback next mesmo quando o
            // handler original possui apenas (request, response).
            await handler(invocation, response, () => {});
            if (outcome === undefined) throw new Error(`Operação sem resposta: ${key}`);
            return outcome;
          },
        });
      }
    }
  }

  const router = express.Router();
  router.use(requireAuth);
  router.get('/', async (request, response) => response.json(await listRequests(request.user)));
  router.get('/:id', async (request, response) => {
    const change = await findRequest(Number(request.params.id));
    if (!change || (request.user.role !== 'admin' && change.requested_by !== request.user.id)) {
      return response.status(404).json({ message: 'Solicitação não encontrada.' });
    }
    return response.json(change);
  });
  router.get('/:id/files/:filename', requireAdmin, async (request, response) => {
    const change = await findRequest(Number(request.params.id));
    const file = change?.files.find((item) => item.filename === request.params.filename);
    if (!file || !/^[\w.-]+$/.test(file.filename)) {
      return response.status(404).json({ message: 'Arquivo não encontrado.' });
    }
    const location = path.join(pendingDirectory, file.filename);
    if (!fs.existsSync(location)) return response.status(404).json({ message: 'Arquivo não encontrado.' });
    response.set('Cache-Control', 'private, no-store');
    return response.type(file.mimetype).sendFile(location);
  });

  for (const [action, approve] of [['approve', true], ['reject', false]]) {
    router.post(`/:id/${action}`, requireAdmin, async (request, response) => {
      const id = Number(request.params.id);
      if (!Number.isSafeInteger(id) || id < 1) return response.status(400).json({ message: 'Identificador inválido.' });
      try {
        const result = await reviewChange({
          id, approve, reviewer: request.user, reason: String(request.body?.reason || '').trim(),
          operations, request,
        });
        if (result.status === 'approved') {
          const change = await findRequest(id);
          cleanupFiles(change.files);
        } else {
          const change = await findRequest(id);
          cleanupFiles(change.files);
        }
        return response.json(result);
      } catch (error) {
        if (error instanceof ReviewError) return response.status(error.status).json({ message: error.message });
        throw error;
      }
    });
  }

  async function intercept(request, response, next) {
    const method = request.method.toLowerCase();
    if (!['post', 'put', 'patch', 'delete'].includes(method) || request.user.role === 'admin') return next();
    const found = findOperation(routers, method, request.path);
    if (!found) return response.status(403).json({ message: 'Ação restrita ao administrador.' });

    const parser = fileParser(found);
    if (request.is('multipart/form-data') && !parser) {
      return response.status(415).json({ message: 'Esta ação não aceita arquivos.' });
    }
    if (parser && !request.is('multipart/form-data')) {
      return response.status(400).json({ message: 'Selecione um arquivo para enviar.' });
    }
    const submit = async () => {
      const files = fileDetails(request);
      try {
        const target = targetFor(found.prefix, found.route, found.params);
        if (target.table && (!Number.isSafeInteger(target.id) || target.id < 1)) {
          cleanupFiles(files);
          return response.status(400).json({ message: 'Identificador inválido.' });
        }
        const snapshot = target.table ? await snapshotFor(target.table, target.id) : null;
        if (target.table && !snapshot) {
          cleanupFiles(files);
          return response.status(404).json({ message: 'Registro não encontrado.' });
        }
        const result = await db.transaction(async () => {
          const created = await createRequest({
            operation: found.key, params: found.params, payload: request.body || {},
            files, target, snapshot, userId: request.user.id,
          });
          await logAudit(request.user.id, 'request', 'change_request', created.lastInsertRowid, found.key);
          return created;
        })();
        return response.status(202).json({ status: 'pending', request_id: result.lastInsertRowid });
      } catch (error) {
        cleanupFiles(files);
        throw error;
      }
    };
    if (parser) return parser(request, response, (error) => error ? uploadErrorHandler(error, request, response, next) : submit().catch(next));
    return submit().catch(next);
  }

  return { router, intercept };
}
