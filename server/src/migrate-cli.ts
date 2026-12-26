import 'dotenv/config';
import { loadConfig } from './config.js';
import { createPool } from './db.js';
import { migrate } from './migrate.js';

const config = loadConfig();
const db = createPool(config.DATABASE_URL, config.DATABASE_SSL);
try {
  const ran = await migrate(db);
  console.log(ran.length ? `Migrações aplicadas: ${ran.join(', ')}` : 'Banco já está atualizado.');
} catch (err) {
  console.error((err as Error).message);
  process.exitCode = 1;
} finally {
  await db.end();
}
