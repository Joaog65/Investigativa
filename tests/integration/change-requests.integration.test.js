import { jest } from '@jest/globals';
import request from 'supertest';
import fs from 'node:fs';
import path from 'node:path';

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL_TEST;
const describeIntegration = TEST_DATABASE_URL ? describe : describe.skip;

describeIntegration('Solicitações reais de alteração em PostgreSQL isolado', () => {
  let app;
  let db;
  let closeDatabase;
  let admin;
  let common;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    process.env.SESSION_SECRET = 'isolated-change-request-integration-secret';
    jest.resetModules();
    ({ db } = await import('../../server/db.js'));
    ({ closeDatabase } = await import('../../server/postgres.js'));
    const { initializeDatabase } = await import('../../server/db.js');
    const { createApp } = await import('../../server/app.js');
    await initializeDatabase();
    app = createApp();
    admin = request.agent(app);
    common = request.agent(app);

    expect((await admin.post('/api/auth/login').send({ username: 'admin', password: 'investigativa' })).status).toBe(200);
    const created = await admin.post('/api/users').send({
      username: 'reviewer_test_user', display_name: 'Investigador Teste', password: 'senha-de-teste', role: 'user',
    });
    expect(created.status).toBe(201);
    expect((await common.post('/api/auth/login').send({ username: 'reviewer_test_user', password: 'senha-de-teste' })).status).toBe(200);
  }, 30000);

  afterAll(async () => {
    if (closeDatabase) await closeDatabase();
  });

  test('somente admin aplica criação e usuário acompanha pendência', async () => {
    const anonymous = await request(app).post('/api/families').send({ name: 'Anônima' });
    expect(anonymous.status).toBe(401);

    const proposed = await common.post('/api/families').send({ name: 'Família Proposta' });
    expect(proposed.status).toBe(202);
    expect(proposed.body.status).toBe('pending');
    const id = proposed.body.request_id;
    expect((await common.get('/api/families')).body).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'Família Proposta' })])
    );
    expect((await common.post(`/api/change-requests/${id}/approve`)).status).toBe(403);
    expect((await common.get('/api/change-requests')).body).toEqual(
      expect.arrayContaining([expect.objectContaining({ id, status: 'pending' })])
    );
    expect((await admin.post(`/api/change-requests/${id}/approve`)).status).toBe(200);
    expect((await admin.post(`/api/change-requests/${id}/approve`)).status).toBe(409);
    expect((await common.get('/api/families')).body).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'Família Proposta' })])
    );
  });

  test('recusa preserva original, e concorrência no registro impede sobrescrever', async () => {
    const created = await admin.post('/api/families').send({ name: 'Família Original' });
    const familyId = created.body.id;
    const rejected = await common.put(`/api/families/${familyId}`).send({ name: 'Negada' });
    expect(rejected.status).toBe(202);
    expect((await admin.post(`/api/change-requests/${rejected.body.request_id}/reject`).send({ reason: 'Incorreto' })).status).toBe(200);
    expect((await common.get(`/api/families/${familyId}`)).body.name).toBe('Família Original');

    const pending = await common.put(`/api/families/${familyId}`).send({ name: 'Antiga' });
    expect(pending.status).toBe(202);
    expect((await admin.put(`/api/families/${familyId}`).send({ name: 'Nova' })).status).toBe(200);
    const conflict = await admin.post(`/api/change-requests/${pending.body.request_id}/approve`);
    expect(conflict.status).toBe(409);
    expect((await common.get(`/api/families/${familyId}`)).body.name).toBe('Nova');
  });

  test('exclusão de família vazia é definitiva; com produto, arquiva sem perder vínculo', async () => {
    const empty = (await admin.post('/api/families').send({ name: 'Família Sem Vínculos' })).body.id;
    const proposal = await common.delete(`/api/families/${empty}`);
    expect(proposal.status).toBe(202);
    expect((await admin.post(`/api/change-requests/${proposal.body.request_id}/approve`)).body.result.archived).toBe(false);
    expect((await admin.get(`/api/families/${empty}`)).status).toBe(404);

    const linked = (await admin.post('/api/families').send({ name: 'Família Com Produto' })).body.id;
    const category = (await admin.post('/api/products/categories').send({ name: 'Categoria Revisão' })).body.id;
    const product = await admin.post('/api/products').send({ family_id: linked, name: 'Produto', category_id: category });
    expect(product.status).toBe(201);
    const linkedProposal = await common.delete(`/api/families/${linked}`);
    expect(linkedProposal.status).toBe(202);
    expect((await admin.post(`/api/change-requests/${linkedProposal.body.request_id}/approve`)).body.result.archived).toBe(true);
    expect((await admin.get(`/api/families/${linked}`)).body.archived_at).toBeTruthy();
  });

  test('escritas auxiliares de outros módulos também exigem revisão', async () => {
    const pending = await common.post('/api/roles').send({ name: 'Cargo Pendente', level: 9 });
    expect(pending.status).toBe(202);
    expect((await admin.post(`/api/change-requests/${pending.body.request_id}/approve`)).status).toBe(200);
    const family = (await admin.post('/api/families').send({ name: 'Família Auxiliar' })).body.id;
    const vehicle = await common.post('/api/vehicles').send({ family_id: family, plate: 'ABC-123' });
    expect(vehicle.status).toBe(202);
    expect((await admin.post(`/api/change-requests/${vehicle.body.request_id}/approve`)).status).toBe(200);
  });

  test('arquivo pendente fica fora da pasta pública; recusa limpa e aprovação publica', async () => {
    const family = (await admin.post('/api/families').send({ name: 'Família Imagens' })).body.id;
    const proposed = await common.post(`/api/families/${family}/logo`)
      .attach('logo', Buffer.from('imagem-teste'), { filename: 'logo.png', contentType: 'image/png' });
    expect(proposed.status).toBe(202);
    const details = (await admin.get(`/api/change-requests/${proposed.body.request_id}`)).body;
    const fileName = details.files[0].filename;
    expect(fs.existsSync(path.join(process.env.UPLOAD_DIR, fileName))).toBe(false);
    expect(fs.existsSync(path.join(process.env.UPLOAD_DIR, '..', 'pending-uploads', fileName))).toBe(true);
    expect((await common.get(`/api/change-requests/${proposed.body.request_id}/files/${fileName}`)).status).toBe(403);
    const preview = await admin.get(`/api/change-requests/${proposed.body.request_id}/files/${fileName}`);
    expect(preview.status).toBe(200);
    expect(preview.headers['content-type']).toMatch(/^image\/png/);
    expect(preview.body).toEqual(Buffer.from('imagem-teste'));
    expect((await admin.post(`/api/change-requests/${proposed.body.request_id}/reject`)).status).toBe(200);
    expect(fs.existsSync(path.join(process.env.UPLOAD_DIR, '..', 'pending-uploads', fileName))).toBe(false);
    expect((await admin.get(`/api/change-requests/${proposed.body.request_id}/files/${fileName}`)).status).toBe(404);
    expect((await admin.get(`/api/families/${family}`)).body.logo_path).toBeNull();

    const accepted = await common.post(`/api/families/${family}/logo`)
      .attach('logo', Buffer.from('imagem-aprovada'), { filename: 'logo.png', contentType: 'image/png' });
    expect(accepted.status).toBe(202);
    expect((await admin.post(`/api/change-requests/${accepted.body.request_id}/approve`)).status).toBe(200);
    const logo = (await admin.get(`/api/families/${family}`)).body.logo_path;
    expect(logo).toMatch(/^\/uploads\//);
    expect(fs.existsSync(path.join(process.env.UPLOAD_DIR, path.basename(logo)))).toBe(true);
  });

  test('duas decisões simultâneas aplicam a mesma criação uma vez', async () => {
    const queued = await common.post('/api/families').send({ name: 'Família Única' });
    const outcomes = await Promise.all([
      admin.post(`/api/change-requests/${queued.body.request_id}/approve`),
      admin.post(`/api/change-requests/${queued.body.request_id}/approve`),
    ]);
    expect(outcomes.map((result) => result.status).sort()).toEqual([200, 409]);
    expect((await admin.get('/api/families')).body.filter((family) => family.name === 'Família Única')).toHaveLength(1);
  });

  test('criações em todos os módulos de dados passam pela fila', async () => {
    const first = (await admin.post('/api/families').send({ name: 'Origem Relação' })).body.id;
    const second = (await admin.post('/api/families').send({ name: 'Destino Relação' })).body.id;
    const category = (await admin.post('/api/products/categories').send({ name: 'Categoria Matriz' })).body.id;
    const cases = [
      ['/api/members', { nickname: 'Novo Membro' }],
      ['/api/relations', { family_a_id: first, family_b_id: second, type: 'alianca' }],
      ['/api/products', { family_id: first, category_id: category, name: 'Novo Produto' }],
      ['/api/investigations', { title: 'Investigação da fila', family_id: first }],
      ['/api/products/categories', { name: 'Nova Categoria' }],
    ];
    for (const [url, payload] of cases) {
      const queued = await common.post(url).send(payload);
      expect(queued.status).toBe(202);
      const approved = await admin.post(`/api/change-requests/${queued.body.request_id}/approve`);
      expect(approved.status).toBe(200);
      expect(approved.body.result.id).toBeTruthy();
    }
    expect((await common.post('/api/users').send({ username: 'admin2' })).status).toBe(403);
    expect((await common.put('/api/profile').send({ display_name: 'Novo Perfil' })).status).toBe(200);
  });

  test('validação falha na aprovação sem consumir a solicitação nem gravar entidade', async () => {
    const invalid = await common.post('/api/members').send({ nickname: '' });
    expect(invalid.status).toBe(202);
    const approved = await admin.post(`/api/change-requests/${invalid.body.request_id}/approve`);
    expect(approved.status).toBe(400);
    expect((await admin.get(`/api/change-requests/${invalid.body.request_id}`)).body.status).toBe('pending');
    expect((await admin.get('/api/members')).body).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ nickname: '' })])
    );
  });

  test('autor vê só suas solicitações; outro usuário não acessa detalhes nem decisões', async () => {
    const other = request.agent(app);
    const created = await admin.post('/api/users').send({
      username: 'outro_investigador', display_name: 'Outro Investigador',
      password: 'senha-de-teste', role: 'user',
    });
    expect(created.status).toBe(201);
    expect((await other.post('/api/auth/login').send({
      username: 'outro_investigador', password: 'senha-de-teste',
    })).status).toBe(200);
    const proposal = await common.post('/api/roles').send({ name: 'Cargo Particular', level: 8 });
    expect(proposal.status).toBe(202);
    expect((await other.get('/api/change-requests')).body).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ id: proposal.body.request_id })])
    );
    expect((await other.get(`/api/change-requests/${proposal.body.request_id}`)).status).toBe(404);
    expect((await other.post(`/api/change-requests/${proposal.body.request_id}/reject`)).status).toBe(403);
    expect((await admin.get('/api/change-requests')).body).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: proposal.body.request_id })])
    );
  });
});
