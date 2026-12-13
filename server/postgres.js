import 'dotenv/config';
import { AsyncLocalStorage } from 'node:async_hooks';
import pg from 'pg';

const { Pool } = pg;
pg.types.setTypeParser(20, Number);

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL não configurada. Defina a URL de conexão do PostgreSQL.');
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const transactionContext = new AsyncLocalStorage();

function postgresSql(sql) {
  let index = 0;
  return sql.replace(/\?/g, () => `$${++index}`);
}

function query(sql, values = []) {
  const client = transactionContext.getStore()?.client;
  return (client ?? pool).query(postgresSql(sql), values);
}

export function afterCommit(callback) {
  const context = transactionContext.getStore();
  if (context) context.afterCommit.push(callback);
  else callback();
}

export const db = {
  prepare(sql) {
    return {
      async get(...values) {
        return (await query(sql, values)).rows[0];
      },
      async all(...values) {
        return (await query(sql, values)).rows;
      },
      async run(...values) {
        const insert = /^\s*INSERT\s+INTO\s+(\w+)/i.exec(sql);
        const returnsId = insert && insert[1] !== 'app_meta';
        const statement = returnsId && !/\bRETURNING\b/i.test(sql) ? `${sql} RETURNING id` : sql;
        const result = await query(statement, values);
        return { changes: result.rowCount, lastInsertRowid: result.rows[0]?.id };
      },
    };
  },
  async exec(sql) {
    await query(sql);
  },
  transaction(callback) {
    return async (...args) => {
      // Uma operação de aprovação pode chamar casos de uso legados que já abrem transação.
      if (transactionContext.getStore()) return callback(...args);
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const context = { client, afterCommit: [] };
        const result = await transactionContext.run(context, () => callback(...args));
        await client.query('COMMIT');
        for (const action of context.afterCommit) {
          try { action(); } catch (error) { console.error('Falha ao limpar arquivo após commit:', error); }
        }
        return result;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    };
  },
};

export async function closeDatabase() {
  await pool.end();
}
