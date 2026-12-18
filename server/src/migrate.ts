import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Db } from './db.js';

const here = path.dirname(fileURLToPath(import.meta.url));
export const defaultMigrationsDir = path.resolve(here, '..', 'migrations');

const FILE_RE = /^\d{3,}_[a-z0-9_]+\.sql$/;

/**
 * Aplica, em ordem, os arquivos migrations/NNN_nome.sql que ainda não foram aplicados.
 * Cada arquivo roda numa transação junto com o registro em schema_migrations: ou entra
 * inteiro ou não entra. Rodar de novo não faz nada. Retorna os nomes aplicados agora.
 */
export async function migrate(db: Db, dir: string = defaultMigrationsDir): Promise<string[]> {
  await db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name       text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
  )`);

  const applied = new Set((await db.query<{ name: string }>('SELECT name FROM schema_migrations')).rows.map((r) => r.name));
  const files = (await readdir(dir)).filter((f) => FILE_RE.test(f)).sort();
  const ran: string[] = [];

  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = await readFile(path.join(dir, file), 'utf8');
    const safeName = file.replace(/'/g, "''"); // nome vem do disco e já passou pelo FILE_RE
    try {
      await db.exec(`BEGIN;\n${sql}\nINSERT INTO schema_migrations (name) VALUES ('${safeName}');\nCOMMIT;`);
    } catch (err) {
      await db.exec('ROLLBACK').catch(() => undefined);
      throw new Error(`Falha na migração ${file}: ${(err as Error).message}`);
    }
    ran.push(file);
  }
  return ran;
}
