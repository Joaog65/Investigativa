import { initializeDatabase } from './db.js';
import { closeDatabase } from './postgres.js';

try {
  await initializeDatabase();
  console.log('Migrações concluídas com sucesso.');
} finally {
  await closeDatabase();
}
