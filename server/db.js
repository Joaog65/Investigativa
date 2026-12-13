import bcrypt from 'bcryptjs';
import { db } from './postgres.js';

export { db };

export function getDatabase() {
  return db;
}

/** Termo de busca normalizado (minúsculo, sem acentos). */
export function normalizeSearchTerm(term) {
  return `%${String(term || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')}%`;
}

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS app_meta (
    key TEXT PRIMARY KEY,
    value TEXT
  );

  CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    display_name TEXT NOT NULL,
    nickname TEXT,
    avatar_path TEXT,
    role TEXT NOT NULL DEFAULT 'user',
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS'))
  );

  CREATE TABLE IF NOT EXISTS audit_log (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id INTEGER,
    entity_name TEXT,
    detail TEXT,
    created_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS'))
  );
  CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_log(entity_type, entity_id);

  CREATE TABLE IF NOT EXISTS change_requests (
    id BIGSERIAL PRIMARY KEY,
    operation TEXT NOT NULL,
    params JSONB NOT NULL DEFAULT '{}'::jsonb,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    files JSONB NOT NULL DEFAULT '[]'::jsonb,
    target_table TEXT,
    target_id INTEGER,
    snapshot JSONB,
    requested_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'pending'
      CHECK (status IN ('pending', 'approved', 'rejected')),
    reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reviewed_at TIMESTAMPTZ
  );
  CREATE INDEX IF NOT EXISTS idx_change_requests_status ON change_requests(status, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_change_requests_author ON change_requests(requested_by, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_change_requests_target ON change_requests(target_table, target_id);

  CREATE TABLE IF NOT EXISTS roles (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    level INTEGER NOT NULL DEFAULT 99,
    description TEXT,
    archived_at TEXT
  );

  CREATE TABLE IF NOT EXISTS families (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    logo_path TEXT,
    description TEXT,
    founded_on TEXT,
    territory TEXT,
    status TEXT NOT NULL DEFAULT 'ativa',
    leader_member_id INTEGER,
    vice_leader_member_id INTEGER,
    location_name TEXT,
    coordinates TEXT,
    location_notes TEXT,
    observations TEXT,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')),
    updated_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')),
    archived_at TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_families_name ON families(name);

  CREATE TABLE IF NOT EXISTS members (
    id SERIAL PRIMARY KEY,
    nickname TEXT NOT NULL,
    full_name TEXT,
    photo_path TEXT,
    status TEXT NOT NULL DEFAULT 'ativo',
    observations TEXT,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')),
    updated_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')),
    archived_at TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_members_nickname ON members(nickname);

  CREATE TABLE IF NOT EXISTS member_ids (
    id SERIAL PRIMARY KEY,
    member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    server_id TEXT NOT NULL,
    UNIQUE(server_id)
  );
  CREATE INDEX IF NOT EXISTS idx_member_ids_server_id ON member_ids(server_id);

  CREATE TABLE IF NOT EXISTS family_memberships (
    id SERIAL PRIMARY KEY,
    member_id INTEGER NOT NULL REFERENCES members(id),
    family_id INTEGER NOT NULL REFERENCES families(id),
    role_id INTEGER REFERENCES roles(id),
    joined_on TEXT NOT NULL,
    left_on TEXT,
    leave_reason TEXT,
    status TEXT NOT NULL DEFAULT 'ativo',
    notes TEXT,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS'))
  );
  CREATE INDEX IF NOT EXISTS idx_memberships_member ON family_memberships(member_id);
  CREATE INDEX IF NOT EXISTS idx_memberships_family ON family_memberships(family_id);

  CREATE TABLE IF NOT EXISTS relations (
    id SERIAL PRIMARY KEY,
    family_a_id INTEGER NOT NULL REFERENCES families(id),
    family_b_id INTEGER NOT NULL REFERENCES families(id),
    type TEXT NOT NULL,
    started_on TEXT,
    description TEXT,
    exceptions TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')),
    archived_at TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_relations_a ON relations(family_a_id);
  CREATE INDEX IF NOT EXISTS idx_relations_b ON relations(family_b_id);

  CREATE TABLE IF NOT EXISTS attachments (
    id SERIAL PRIMARY KEY,
    entity_type TEXT NOT NULL,
    entity_id INTEGER NOT NULL,
    file_path TEXT NOT NULL,
    category TEXT,
    caption TEXT,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS'))
  );
  CREATE INDEX IF NOT EXISTS idx_attachments_entity ON attachments(entity_type, entity_id);

  CREATE TABLE IF NOT EXISTS product_categories (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    name_normalized TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS'))
  );

  CREATE TABLE IF NOT EXISTS family_products (
    id SERIAL PRIMARY KEY,
    family_id INTEGER NOT NULL REFERENCES families(id),
    name TEXT NOT NULL,
    photo_path TEXT,
    description TEXT,
    category TEXT,
    category_id INTEGER REFERENCES product_categories(id) ON DELETE RESTRICT,
    price_street TEXT,
    price_partner TEXT,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')),
    updated_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS'))
  );
  CREATE INDEX IF NOT EXISTS idx_family_products_family ON family_products(family_id);

  CREATE TABLE IF NOT EXISTS family_vehicles (
    id SERIAL PRIMARY KEY,
    family_id INTEGER NOT NULL REFERENCES families(id),
    plate TEXT NOT NULL,
    photo_path TEXT,
    owner_member_id INTEGER REFERENCES members(id) ON DELETE SET NULL,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')),
    updated_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS'))
  );
  CREATE INDEX IF NOT EXISTS idx_family_vehicles_family ON family_vehicles(family_id);

  CREATE TABLE IF NOT EXISTS investigations (
    id SERIAL PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT,
    family_id INTEGER REFERENCES families(id),
    status TEXT NOT NULL DEFAULT 'aberta',
    investigation_date TEXT,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')),
    updated_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')),
    archived_at TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_investigations_status ON investigations(status);

  CREATE TABLE IF NOT EXISTS investigation_members (
    id SERIAL PRIMARY KEY,
    investigation_id INTEGER NOT NULL REFERENCES investigations(id) ON DELETE CASCADE,
    member_id INTEGER NOT NULL REFERENCES members(id),
    involvement TEXT,
    UNIQUE(investigation_id, member_id)
  );
  CREATE INDEX IF NOT EXISTS idx_inv_members_investigation ON investigation_members(investigation_id);

  CREATE TABLE IF NOT EXISTS investigation_notes (
    id SERIAL PRIMARY KEY,
    investigation_id INTEGER NOT NULL REFERENCES investigations(id) ON DELETE CASCADE,
    note TEXT NOT NULL,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS'))
  );
  CREATE INDEX IF NOT EXISTS idx_inv_notes_investigation ON investigation_notes(investigation_id);
`;

const DEFAULT_ROLES = [
  ['Dono', 1],
  ['Líder', 2],
  ['Sub-líder', 3],
  ['Gerente', 4],
  ['Braço direito', 5],
  ['Recrutador', 6],
  ['Membro', 7],
  ['Novato', 8],
];

export async function logAudit(userId, action, entityType, entityId, entityName, detail = '') {
  await db.prepare(`INSERT INTO audit_log (user_id, action, entity_type, entity_id, entity_name, detail)
    VALUES (?, ?, ?, ?, ?, ?)`).run(userId, action, entityType, entityId, entityName, detail || null);
}

async function migrateProductCategories() {
  await db.exec("ALTER TABLE family_products ADD COLUMN IF NOT EXISTS category_id INTEGER");

  const constraint = await db.prepare(
    "SELECT 1 FROM pg_constraint WHERE conname = 'family_products_category_id_fkey'"
  ).get();
  if (!constraint) {
    await db.exec("ALTER TABLE family_products ADD CONSTRAINT family_products_category_id_fkey FOREIGN KEY (category_id) REFERENCES product_categories(id) ON DELETE RESTRICT");
  }

  await db.exec("CREATE INDEX IF NOT EXISTS idx_family_products_category ON family_products(category_id)");

  const legacy = await db.prepare(`
    SELECT DISTINCT TRIM(category) AS name
    FROM family_products
    WHERE category IS NOT NULL AND TRIM(category) <> ''
  `).all();

  for (const row of legacy) {
    const name = String(row.name || '').trim();
    if (!name) continue;
    const normalized = name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\u00e7/g, 'c');
    await db.prepare(`
      INSERT INTO product_categories (name, name_normalized)
      VALUES (?, ?)
      ON CONFLICT (name_normalized) DO NOTHING
    `).run(name, normalized);
  }

  await db.exec(`
    UPDATE family_products p
    SET category_id = c.id
    FROM product_categories c
    WHERE p.category_id IS NULL
      AND p.category IS NOT NULL
      AND TRIM(p.category) <> ''
      AND c.name_normalized = app_unaccent(TRIM(p.category))
  `);

  await db.exec(`
    UPDATE family_products p
    SET category = c.name
    FROM product_categories c
    WHERE p.category_id = c.id
  `);
}

export async function initializeDatabase() {
  await db.exec(`CREATE OR REPLACE FUNCTION app_unaccent(value TEXT) RETURNS TEXT
    LANGUAGE SQL IMMUTABLE PARALLEL SAFE AS $$
      SELECT translate(lower(value), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc')
    $$`);
  await db.exec(SCHEMA);
  await db.exec(`DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'families_leader_member_id_fkey') THEN
      ALTER TABLE families ADD CONSTRAINT families_leader_member_id_fkey
        FOREIGN KEY (leader_member_id) REFERENCES members(id);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'families_vice_leader_member_id_fkey') THEN
      ALTER TABLE families ADD CONSTRAINT families_vice_leader_member_id_fkey
        FOREIGN KEY (vice_leader_member_id) REFERENCES members(id);
    END IF;
  END $$;`);
  await migrateProductCategories();

  const usersCount = await db.prepare('SELECT COUNT(*) AS total FROM users').get();
  if (!usersCount.total) {
    const passwordHash = bcrypt.hashSync('investigativa', 10);
    const result = await db.prepare(
      'INSERT INTO users (username, password_hash, display_name, role) VALUES (?, ?, ?, ?)'
    ).run('admin', passwordHash, 'Administrador', 'admin');
    await logAudit(null, 'seed', 'user', result.lastInsertRowid, 'admin',
      'Usuário administrador inicial criado (senha padrão: investigativa).');
  }

  const rolesCount = await db.prepare('SELECT COUNT(*) AS total FROM roles').get();
  if (!rolesCount.total) {
    const insertRole = db.prepare('INSERT INTO roles (name, level) VALUES (?, ?)');
    for (const [name, level] of DEFAULT_ROLES) await insertRole.run(name, level);
  }
}
