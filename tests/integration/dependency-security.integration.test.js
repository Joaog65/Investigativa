import { jest } from '@jest/globals';
import request from 'supertest';
import { gzipSync } from 'node:zlib';
import { randomUUID } from 'node:crypto';
import { unlink } from 'node:fs/promises';
import path from 'node:path';

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL_TEST;
const describeIntegration = TEST_DATABASE_URL ? describe : describe.skip;
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aFfcAAAAASUVORK5CYII=',
  'base64'
);

describeIntegration('Dependências HTTP, sessão e uploads (integração)', () => {
  let app;
  let db;
  let closeDatabase;
  let agent;
  let familyId;
  const files = [];
  const familyName = `Família Segurança ${randomUUID()}`;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'integration-test-secret';

    jest.resetModules();
    const database = await import('../../server/db.js');
    db = database.db;
    ({ closeDatabase } = await import('../../server/postgres.js'));
    const { createApp } = await import('../../server/app.js');
    await database.initializeDatabase();
    app = createApp();
    agent = request.agent(app);
    const login = await agent.post('/api/auth/login').send({ username: 'admin', password: 'investigativa' });
    expect(login.status).toBe(200);
    const family = await agent.post('/api/families').send({ name: familyName });
    expect(family.status).toBe(201);
    familyId = family.body.id;
  });

  afterAll(async () => {
    for (const file of files) await unlink(file).catch((error) => {
      if (error.code !== 'ENOENT') throw error;
    });
    if (closeDatabase) await closeDatabase();
  });

  test('JSON comprimido autentica e o cookie httpOnly mantém a sessão', async () => {
    const compressedAgent = request.agent(app);
    const response = await compressedAgent.post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .set('Content-Encoding', 'gzip')
      .serialize((body) => body)
      .send(gzipSync(JSON.stringify({ username: 'admin', password: 'investigativa' })));

    expect(response.status).toBe(200);
    expect(response.headers['set-cookie'].join(';')).toMatch(/HttpOnly/i);
    const me = await compressedAgent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user.username).toBe('admin');
    expect(me.body.user).not.toHaveProperty('password_hash');
  });

  test('JSON e query string preservam os contratos de cadastro e pesquisa', async () => {
    const created = await agent.post('/api/families').send({
      name: familyName,
      description: 'Regressão de parsing',
    });
    expect(created.status).toBe(201);
    familyId = created.body.id;

    const result = await agent.get('/api/families').query({ search: familyName, status: 'all' });
    expect(result.status).toBe(200);
    expect(result.body).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: familyId, name: familyName, description: 'Regressão de parsing' }),
    ]));
  });

  test('bytes inválidos após o gzip retornam erro sem derrubar o processo', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const response = await request(app).post('/api/auth/login')
        .set('Content-Type', 'application/json')
        .set('Content-Encoding', 'gzip')
        .serialize((body) => body)
        .send(Buffer.concat([
          gzipSync(JSON.stringify({ username: 'admin', password: 'investigativa' })),
          Buffer.from('invalid-trailing-bytes'),
        ]))
        .timeout({ response: 3000, deadline: 5000 });
      // O contrato atual da aplicação usa erro genérico para falhas de parsing.
      expect(response.status).toBe(500);
      expect(response.body.message).toBe('Não foi possível processar a solicitação.');
      expect((await request(app).get('/api/health')).status).toBe(200);
    } finally {
      log.mockRestore();
    }
  });

  test('imagem permitida é armazenada e servida com o vínculo correto', async () => {
    const uploaded = await agent.post(`/api/families/${familyId}/logo`)
      .attach('logo', PNG, { filename: 'security.png', contentType: 'image/png' });
    expect(uploaded.status).toBe(200);
    expect(uploaded.body.url).toMatch(/^\/uploads\/[^/]+\.png$/);
    files.push(path.join(process.cwd(), 'server/uploads', path.basename(uploaded.body.url)));

    const saved = await db.prepare('SELECT logo_path FROM families WHERE id = ?').get(familyId);
    expect(saved.logo_path).toBe(uploaded.body.url);

    const image = await request(app).get(uploaded.body.url);
    expect(image.status).toBe(200);
    expect(image.headers['content-type']).toMatch(/image\/png/);
    expect(image.body).toEqual(PNG);
  });

  test('tipo e tamanho inválidos não substituem o logo nem derrubam a API', async () => {
    const before = await db.prepare('SELECT logo_path FROM families WHERE id = ?').get(familyId);

    const invalidType = await agent.post(`/api/families/${familyId}/logo`)
      .attach('logo', Buffer.from('não é uma imagem'), { filename: 'security.txt', contentType: 'text/plain' });
    expect(invalidType.status).toBe(400);

    const tooLarge = await agent.post(`/api/families/${familyId}/logo`)
      .attach('logo', Buffer.alloc(5 * 1024 * 1024 + 1), { filename: 'large.png', contentType: 'image/png' });
    expect(tooLarge.status).toBe(400);
    expect(tooLarge.body.message).toMatch(/5 MB/);

    const after = await db.prepare('SELECT logo_path FROM families WHERE id = ?').get(familyId);
    expect(after.logo_path).toBe(before.logo_path);
    expect((await request(app).get('/api/health')).status).toBe(200);
  });

  test('rotas protegidas exigem sessão e logout remove o acesso', async () => {
    expect((await request(app).get('/api/families')).status).toBe(401);
    expect((await agent.post('/api/auth/logout')).status).toBe(200);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });
});
