import express from 'express';

import { db, logAudit } from '../db.js';
import { sanitizeId, upload, removeUploadFile, uploadErrorHandler } from '../helpers.js';
import { requireAuth } from '../auth.js';

const router = express.Router();
router.use(requireAuth);

const VEHICLE_SQL = `
  SELECT v.*, f.name AS family_name, f.logo_path AS family_logo,
         m.nickname AS owner_nickname, m.photo_path AS owner_photo
  FROM family_vehicles v
  JOIN families f ON f.id = v.family_id
  LEFT JOIN members m ON m.id = v.owner_member_id
`;

router.get('/', async (request, response) => {
  const conditions = [];
  const params = [];

  const familyId = sanitizeId(request.query?.family);
  if (familyId) {
    conditions.push('v.family_id = ?');
    params.push(familyId);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const vehicles = await db.
  prepare(`${VEHICLE_SQL} ${where} ORDER BY f.name ASC, v.plate ASC`).
  all(...params);

  return response.json(vehicles);
});

router.post('/', async (request, response) => {
  const familyId = sanitizeId(request.body?.family_id);
  const plate = String(request.body?.plate || '').trim().toUpperCase();
  const ownerMemberId = sanitizeId(request.body?.owner_member_id);

  if (!familyId) return response.status(400).json({ message: 'O carro precisa estar vinculado a uma família.' });
  if (!plate) return response.status(400).json({ message: 'A placa do carro é obrigatória.' });

  const family = await db.prepare('SELECT * FROM families WHERE id = ? AND archived_at IS NULL').get(familyId);
  if (!family) return response.status(404).json({ message: 'Família não encontrada ou arquivada.' });

  if (ownerMemberId) {
    const owner = await db.prepare('SELECT id FROM members WHERE id = ? AND archived_at IS NULL').get(ownerMemberId);
    if (!owner) return response.status(404).json({ message: 'Dono (membro) não encontrado.' });
  }

  const result = await db.
  prepare(`
      INSERT INTO family_vehicles (family_id, plate, owner_member_id, created_by)
      VALUES (?, ?, ?, ?)
    `).
  run(familyId, plate, ownerMemberId, request.user.id);

  await logAudit(
    request.user.id,
    'create',
    'vehicle',
    result.lastInsertRowid,
    plate,
    `Família: ${family.name}`
  );
  return response.status(201).json({ id: result.lastInsertRowid });
});

router.put('/:id', async (request, response) => {
  const vehicleId = sanitizeId(request.params.id);
  if (!vehicleId) return response.status(400).json({ message: 'Identificador inválido.' });

  const vehicle = await db.
  prepare(`${VEHICLE_SQL} WHERE v.id = ?`).
  get(vehicleId);
  if (!vehicle) return response.status(404).json({ message: 'Carro não encontrado.' });

  const plate = String(request.body?.plate ?? vehicle.plate).trim().toUpperCase() || vehicle.plate;
  const ownerMemberId = request.body?.owner_member_id !== undefined ?
  sanitizeId(request.body.owner_member_id) :
  vehicle.owner_member_id;

  if (ownerMemberId) {
    const owner = await db.prepare('SELECT id FROM members WHERE id = ? AND archived_at IS NULL').get(ownerMemberId);
    if (!owner) return response.status(404).json({ message: 'Dono (membro) não encontrado.' });
  }

  await db.prepare(`
    UPDATE family_vehicles SET plate = ?, owner_member_id = ?, updated_at = to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
    WHERE id = ?
  `).run(plate, ownerMemberId, vehicleId);

  await logAudit(request.user.id, 'update', 'vehicle', vehicleId, plate, `Família: ${vehicle.family_name}`);
  return response.json({ ok: true });
});

router.post('/:id/photo', upload.single('photo'), async (request, response) => {
  const vehicleId = sanitizeId(request.params.id);
  if (!vehicleId) return response.status(400).json({ message: 'Identificador inválido.' });
  if (!request.file) return response.status(400).json({ message: 'Selecione uma imagem para enviar.' });

  const vehicle = await db.
  prepare(`${VEHICLE_SQL} WHERE v.id = ?`).
  get(vehicleId);
  if (!vehicle) return response.status(404).json({ message: 'Carro não encontrado.' });

  const url = `/uploads/${request.file.filename}`;
  await db.prepare("UPDATE family_vehicles SET photo_path = ?, updated_at = to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS') WHERE id = ?").run(url, vehicleId);

  if (vehicle.photo_path) removeUploadFile(vehicle.photo_path);

  await logAudit(request.user.id, 'update', 'vehicle', vehicleId, vehicle.plate, 'Foto atualizada.');
  return response.json({ url });
}, uploadErrorHandler);

router.delete('/:id', async (request, response) => {
  const vehicleId = sanitizeId(request.params.id);
  if (!vehicleId) return response.status(400).json({ message: 'Identificador inválido.' });

  const vehicle = await db.
  prepare(`${VEHICLE_SQL} WHERE v.id = ?`).
  get(vehicleId);
  if (!vehicle) return response.status(404).json({ message: 'Carro não encontrado.' });

  await db.prepare('DELETE FROM family_vehicles WHERE id = ?').run(vehicleId);
  if (vehicle.photo_path) removeUploadFile(vehicle.photo_path);

  await logAudit(request.user.id, 'delete', 'vehicle', vehicleId, vehicle.plate, `Família: ${vehicle.family_name}`);
  return response.json({ ok: true });
});

export default router;
