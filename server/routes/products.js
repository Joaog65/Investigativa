import express from 'express';

import { db, logAudit, normalizeSearchTerm } from '../db.js';
import { sanitizeId, upload, removeUploadFile, uploadErrorHandler } from '../helpers.js';
import { requireAuth } from '../auth.js';

const router = express.Router();
router.use(requireAuth);

export function normalizeCategoryName(name) {
  return String(name || '').trim().replace(/\s+/g, ' ');
}

export function normalizedCategoryKey(name) {
  return normalizeCategoryName(name)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ç/g, 'c');
}

async function resolveCategory(categoryIdInput) {
  const categoryId = sanitizeId(categoryIdInput);
  if (!categoryId) return { error: 'Selecione uma categoria válida.' };

  const category = await db.prepare('SELECT id, name FROM product_categories WHERE id = ?').get(categoryId);
  if (!category) return { error: 'Categoria não encontrada.' };
  return { category };
}

router.get('/categories', async (_request, response) => {
  const categories = await db.prepare(`
    SELECT c.id, c.name, c.created_at,
      COUNT(p.id)::int AS product_count
    FROM product_categories c
    LEFT JOIN family_products p ON p.category_id = c.id
    GROUP BY c.id, c.name, c.created_at
    ORDER BY lower(c.name) ASC
  `).all();
  return response.json(categories);
});

router.post('/categories', async (request, response) => {
  const name = normalizeCategoryName(request.body?.name);
  if (!name) return response.status(400).json({ message: 'O nome da categoria é obrigatório.' });

  const key = normalizedCategoryKey(name);
  const duplicate = await db.prepare('SELECT id FROM product_categories WHERE name_normalized = ?').get(key);
  if (duplicate) return response.status(409).json({ message: 'Já existe uma categoria com esse nome.' });

  const result = await db.prepare(`
    INSERT INTO product_categories (name, name_normalized)
    VALUES (?, ?)
  `).run(name, key);

  await logAudit(request.user.id, 'create', 'product_category', result.lastInsertRowid, name);
  return response.status(201).json({ id: result.lastInsertRowid, name });
});

router.put('/categories/:id', async (request, response) => {
  const categoryId = sanitizeId(request.params.id);
  if (!categoryId) return response.status(400).json({ message: 'Identificador inválido.' });

  const category = await db.prepare('SELECT * FROM product_categories WHERE id = ?').get(categoryId);
  if (!category) return response.status(404).json({ message: 'Categoria não encontrada.' });

  const name = normalizeCategoryName(request.body?.name);
  if (!name) return response.status(400).json({ message: 'O nome da categoria é obrigatório.' });

  const key = normalizedCategoryKey(name);
  const duplicate = await db.prepare(
    'SELECT id FROM product_categories WHERE name_normalized = ? AND id <> ?'
  ).get(key, categoryId);
  if (duplicate) return response.status(409).json({ message: 'Já existe uma categoria com esse nome.' });

  await db.prepare('UPDATE product_categories SET name = ?, name_normalized = ? WHERE id = ?').run(name, key, categoryId);
  await db.prepare('UPDATE family_products SET category = ? WHERE category_id = ?').run(name, categoryId);
  await logAudit(request.user.id, 'update', 'product_category', categoryId, name, `Nome anterior: ${category.name}`);
  return response.json({ ok: true });
});

router.delete('/categories/:id', async (request, response) => {
  const categoryId = sanitizeId(request.params.id);
  if (!categoryId) return response.status(400).json({ message: 'Identificador inválido.' });

  const category = await db.prepare('SELECT * FROM product_categories WHERE id = ?').get(categoryId);
  if (!category) return response.status(404).json({ message: 'Categoria não encontrada.' });

  const usage = await db.prepare('SELECT COUNT(*)::int AS total FROM family_products WHERE category_id = ?').get(categoryId);
  if ((usage?.total || 0) > 0) {
    return response.status(409).json({ message: 'Não é possível excluir uma categoria que possui produtos vinculados.' });
  }

  await db.prepare('DELETE FROM product_categories WHERE id = ?').run(categoryId);
  await logAudit(request.user.id, 'delete', 'product_category', categoryId, category.name);
  return response.json({ ok: true });
});

// Catálogo geral (com filtro por família/categoria)
router.get('/', async (request, response) => {
  const { family = '', search = '', category = '' } = request.query;
  const conditions = [];
  const params = [];

  if (family) {
    conditions.push('p.family_id = ?');
    params.push(Number(family));
  }

  if (category) {
    const categoryId = sanitizeId(category);
    if (categoryId) {
      conditions.push('p.category_id = ?');
      params.push(categoryId);
    }
  }

  if (search) {
    conditions.push(
      "(app_unaccent(lower(p.name)) LIKE ? OR app_unaccent(lower(COALESCE(p.description, ''))) LIKE ? OR app_unaccent(lower(COALESCE(c.name, p.category, ''))) LIKE ?)"
    );
    const term = normalizeSearchTerm(search);
    params.push(term, term, term);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const products = await db.
  prepare(`
      SELECT p.*, c.name AS category_name, f.name AS family_name, f.logo_path AS family_logo, f.status AS family_status
      FROM family_products p
      LEFT JOIN product_categories c ON c.id = p.category_id
      JOIN families f ON f.id = p.family_id
      ${where}
      ORDER BY f.name ASC, COALESCE(c.name, p.category) ASC NULLS LAST, p.name ASC
    `).
  all(...params);

  return response.json(products.map((product) => ({ ...product, category: product.category_name || product.category || '' })));
});

router.post('/', async (request, response) => {
  const familyId = sanitizeId(request.body?.family_id);
  const name = String(request.body?.name || '').trim();

  if (!familyId) return response.status(400).json({ message: 'Produto precisa estar vinculado a uma família.' });
  if (!name) return response.status(400).json({ message: 'O nome do produto é obrigatório.' });

  const resolved = await resolveCategory(request.body?.category_id);
  if (resolved.error) return response.status(400).json({ message: resolved.error });

  const family = await db.prepare('SELECT * FROM families WHERE id = ? AND archived_at IS NULL').get(familyId);
  if (!family) return response.status(404).json({ message: 'Família não encontrada ou arquivada.' });

  const result = await db.
  prepare(`
      INSERT INTO family_products (family_id, name, description, category, category_id, price_street, price_partner, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).
  run(
    familyId,
    name,
    String(request.body?.description || '').trim() || null,
    resolved.category.name,
    resolved.category.id,
    String(request.body?.price_street || '').trim() || null,
    String(request.body?.price_partner || '').trim() || null,
    request.user.id
  );

  await logAudit(request.user.id, 'create', 'product', result.lastInsertRowid, name, `Família: ${family.name}`);
  return response.status(201).json({ id: result.lastInsertRowid });
});

router.put('/:id', async (request, response) => {
  const productId = sanitizeId(request.params.id);
  if (!productId) return response.status(400).json({ message: 'Identificador inválido.' });

  const product = await db.
  prepare('SELECT p.*, f.name AS family_name FROM family_products p JOIN families f ON f.id = p.family_id WHERE p.id = ?').
  get(productId);
  if (!product) return response.status(404).json({ message: 'Produto não encontrado.' });

  const resolved = await resolveCategory(request.body?.category_id ?? product.category_id);
  if (resolved.error) return response.status(400).json({ message: resolved.error });

  const name = String(request.body?.name ?? product.name).trim() || product.name;
  const description = request.body?.description !== undefined ?
  String(request.body.description).trim() || null :
  product.description;
  const price_street = request.body?.price_street !== undefined ?
  String(request.body.price_street).trim() || null :
  product.price_street;
  const price_partner = request.body?.price_partner !== undefined ?
  String(request.body.price_partner).trim() || null :
  product.price_partner;

  await db.prepare(`
    UPDATE family_products SET name = ?, description = ?, category = ?, category_id = ?,
      price_street = ?, price_partner = ?, updated_at = to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
    WHERE id = ?
  `).run(name, description, resolved.category.name, resolved.category.id, price_street, price_partner, productId);

  await logAudit(request.user.id, 'update', 'product', productId, name, `Família: ${product.family_name}`);
  return response.json({ ok: true });
});

router.post('/:id/photo', upload.single('photo'), async (request, response) => {
  const productId = sanitizeId(request.params.id);
  if (!productId) return response.status(400).json({ message: 'Identificador inválido.' });
  if (!request.file) return response.status(400).json({ message: 'Selecione uma imagem para enviar.' });

  const product = await db.
  prepare('SELECT p.*, f.name AS family_name FROM family_products p JOIN families f ON f.id = p.family_id WHERE p.id = ?').
  get(productId);
  if (!product) return response.status(404).json({ message: 'Produto não encontrado.' });

  const url = `/uploads/${request.file.filename}`;
  await db.prepare("UPDATE family_products SET photo_path = ?, updated_at = to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS') WHERE id = ?").run(url, productId);

  if (product.photo_path) removeUploadFile(product.photo_path);

  await logAudit(request.user.id, 'update', 'product', productId, product.name, `Foto atualizada. Família: ${product.family_name}`);
  return response.json({ url });
}, uploadErrorHandler);

router.delete('/:id', async (request, response) => {
  const productId = sanitizeId(request.params.id);
  if (!productId) return response.status(400).json({ message: 'Identificador inválido.' });

  const product = await db.
  prepare('SELECT p.*, f.name AS family_name FROM family_products p JOIN families f ON f.id = p.family_id WHERE p.id = ?').
  get(productId);
  if (!product) return response.status(404).json({ message: 'Produto não encontrado.' });

  await db.prepare('DELETE FROM family_products WHERE id = ?').run(productId);
  if (product.photo_path) removeUploadFile(product.photo_path);

  await logAudit(request.user.id, 'archive', 'product', productId, product.name, `Excluído. Família: ${product.family_name}`);
  return response.json({ ok: true });
});

export default router;
