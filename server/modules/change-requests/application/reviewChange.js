import fs from 'node:fs';
import path from 'node:path';
import { db, logAudit } from '../../../db.js';
import { uploadDirectory } from '../../../helpers.js';
import { findRequest, snapshotFor, decide } from '../infrastructure/changeRequestRepository.js';

export class ReviewError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function reviewChange({ id, reviewer, reason, approve, operations, request }) {
  const copies = [];
  try {
    return await db.transaction(async () => {
      const change = await findRequest(id, true);
      if (!change) throw new ReviewError(404, 'Solicitação não encontrada.');
      if (change.status !== 'pending') throw new ReviewError(409, 'Solicitação já decidida.');
      if (change.requested_by === reviewer.id) throw new ReviewError(403, 'Não é permitido revisar a própria solicitação.');
      if (!approve) {
        await decide(id, 'rejected', reviewer.id, reason);
        await logAudit(reviewer.id, 'reject', 'change_request', id, change.operation, reason);
        return { status: 'rejected' };
      }

      const operation = operations.get(change.operation);
      if (!operation) throw new ReviewError(409, 'Operação não está mais disponível.');
      if (change.target_table) {
        const current = await snapshotFor(change.target_table, change.target_id, true);
        if (JSON.stringify(current) !== JSON.stringify(change.snapshot)) {
          throw new ReviewError(409, 'O registro mudou desde a solicitação. Recuse e envie uma nova proposta.');
        }
      }
      const files = change.files.map((file) => {
        // Nunca aceitar caminhos arbitrários do JSON: nomes gerados pelo servidor.
        if (!/^[\w.-]+$/.test(file.filename)) throw new ReviewError(400, 'Arquivo pendente inválido.');
        const pending = path.join(operation.pendingDirectory, file.filename);
        const active = path.join(uploadDirectory, file.filename);
        fs.copyFileSync(pending, active, fs.constants.COPYFILE_EXCL);
        copies.push(active);
        return { ...file, path: active };
      });

      const outcome = await operation.apply(request, reviewer, change, files);
      await decide(id, 'approved', reviewer.id, reason);
      await logAudit(reviewer.id, 'approve', 'change_request', id, change.operation,
        `Solicitante #${change.requested_by}; resultado ${JSON.stringify(outcome).slice(0, 300)}`);
      return { status: 'approved', result: outcome };
    })();
  } catch (error) {
    for (const file of copies) fs.rmSync(file, { force: true });
    throw error;
  }
}
