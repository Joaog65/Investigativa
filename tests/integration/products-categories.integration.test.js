import { jest } from '@jest/globals';
import request from 'supertest';

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL_TEST;
const describeIntegration = TEST_DATABASE_URL ? describe : describe.skip;

describeIntegration('Product categories and products (integration)', () => {
  let app;
  let db;
  let initializeDatabase;
  let closeDatabase;
  let agent;
  let familyId;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'integration-test-secret';

    jest.resetModules();
    ({ db, initializeDatabase } = await import('../../server/db.js'));
    ({ closeDatabase } = await import('../../server/postgres.js'));
    const { createApp } = await import('../../server/app.js');

    await initializeDatabase();
    await resetDatabase(db);

    app = createApp();
    agent = request.agent(app);

    const loginResponse = await agent
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'investigativa' });
    expect(loginResponse.status).toBe(200);

    const familyResponse = await agent
      .post('/api/families')
      .send({ name: 'Familia Teste Produtos', status: 'ativa' });
    expect(familyResponse.status).toBe(201);
    familyId = familyResponse.body.id;
  });

  afterAll(async () => {
    if (closeDatabase) await closeDatabase();
  });

  test('creates category, lists it, and creates product linked to category', async () => {
    const createCategory = await agent
      .post('/api/products/categories')
      .send({ name: 'Fuzis' });

    expect(createCategory.status).toBe(201);
    expect(createCategory.body.name).toBe('Fuzis');
    const categoryId = createCategory.body.id;
    expect(categoryId).toBeTruthy();

    const listCategories = await agent.get('/api/products/categories');
    expect(listCategories.status).toBe(200);
    expect(listCategories.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: categoryId, name: 'Fuzis', product_count: 0 }),
      ])
    );

    const createProduct = await agent.post('/api/products').send({
      family_id: familyId,
      name: 'AK-47',
      category_id: categoryId,
      description: 'Produto de teste',
      price_street: '1000',
      price_partner: '800',
    });

    expect(createProduct.status).toBe(201);
    expect(createProduct.body.id).toBeTruthy();

    const filtered = await agent.get(`/api/products?category=${categoryId}`);
    expect(filtered.status).toBe(200);
    expect(filtered.body).toHaveLength(1);
    expect(filtered.body[0]).toMatchObject({
      name: 'AK-47',
      category_id: categoryId,
      category: 'Fuzis',
      family_id: familyId,
    });
  });

  test('rejects duplicated category name (case-insensitive)', async () => {
    const response = await agent
      .post('/api/products/categories')
      .send({ name: 'fuzis' });

    expect(response.status).toBe(409);
    expect(response.body.message).toMatch(/existe/i);
  });

  test('blocks product creation without category and blocks deleting category in use', async () => {
    const category = await agent.post('/api/products/categories').send({ name: 'Submetralhadoras' });
    expect(category.status).toBe(201);
    const categoryId = category.body.id;

    const missingCategory = await agent.post('/api/products').send({
      family_id: familyId,
      name: 'Produto sem categoria',
    });

    expect(missingCategory.status).toBe(400);
    expect(missingCategory.body.message).toMatch(/categoria/i);

    const createProduct = await agent.post('/api/products').send({
      family_id: familyId,
      name: 'Uzi',
      category_id: categoryId,
    });
    expect(createProduct.status).toBe(201);

    const deleteInUse = await agent.delete(`/api/products/categories/${categoryId}`);
    expect(deleteInUse.status).toBe(409);
    expect(deleteInUse.body.message).toMatch(/produtos vinculados/i);
  });
});

async function resetDatabase(db) {
  await db.exec(`
    TRUNCATE TABLE
      investigation_notes,
      investigation_members,
      investigations,
      attachments,
      family_vehicles,
      family_products,
      product_categories,
      relations,
      family_memberships,
      member_ids,
      members,
      families,
      audit_log,
      users,
      roles,
      app_meta
    RESTART IDENTITY CASCADE
  `);

  const bcrypt = (await import('bcryptjs')).default;
  const passwordHash = bcrypt.hashSync('investigativa', 10);
  await db.prepare(
    "INSERT INTO users (username, password_hash, display_name, role) VALUES (?, ?, ?, ?)"
  ).run('admin', passwordHash, 'Administrador', 'admin');

  const roles = [
    ['Dono', 1],
    ['Lider', 2],
    ['Sub-lider', 3],
    ['Gerente', 4],
    ['Braco direito', 5],
    ['Recrutador', 6],
    ['Membro', 7],
    ['Novato', 8],
  ];
  const insertRole = db.prepare('INSERT INTO roles (name, level) VALUES (?, ?)');
  for (const [name, level] of roles) await insertRole.run(name, level);
}
