import { db } from '../../../db.js';
import { TARGET_TABLES } from '../domain/operations.js';

export async function snapshotFor(table, id, lock = false) {
  if (!table || !TARGET_TABLES.has(table) || !Number.isInteger(id) || id < 1) return null;
  const row = await db.prepare(
    `SELECT to_jsonb(t) AS snapshot FROM ${table} t WHERE id = ?${lock ? ' FOR UPDATE' : ''}`
  ).get(id);
  return row?.snapshot ?? null;
}

export async function createRequest(data) {
  return db.prepare(`
    INSERT INTO change_requests (operation, params, payload, files, target_table, target_id, snapshot, requested_by)
    VALUES (?, ?::jsonb, ?::jsonb, ?::jsonb, ?, ?, ?::jsonb, ?)
  `).run(
    data.operation, JSON.stringify(data.params), JSON.stringify(data.payload),
    JSON.stringify(data.files), data.target.table, data.target.id,
    JSON.stringify(data.snapshot), data.userId
  );
}

export const findRequest = (id, lock = false) =>
  db.prepare(`SELECT c.*, u.display_name AS requester_name
    FROM change_requests c LEFT JOIN users u ON u.id = c.requested_by
    WHERE c.id = ?${lock ? ' FOR UPDATE OF c' : ''}`).get(id);

export async function listRequests(user) {
  return db.prepare(`
    SELECT c.id, c.operation, c.params, c.payload, c.files, c.target_table, c.target_id,
      c.status, c.reason, c.created_at, c.reviewed_at, c.requested_by,
      u.display_name AS requester_name, reviewer.display_name AS reviewer_name
    FROM change_requests c
    LEFT JOIN users u ON u.id = c.requested_by
    LEFT JOIN users reviewer ON reviewer.id = c.reviewed_by
    ${user.role === 'admin' ? '' : 'WHERE c.requested_by = ?'}
    ORDER BY c.created_at DESC, c.id DESC LIMIT 200
  `).all(...(user.role === 'admin' ? [] : [user.id]));
}

export async function decide(id, status, reviewerId, reason) {
  await db.prepare(`
    UPDATE change_requests SET status = ?, reviewed_by = ?, reviewed_at = NOW(), reason = ?
    WHERE id = ? AND status = 'pending'
  `).run(status, reviewerId, reason, id);
}
