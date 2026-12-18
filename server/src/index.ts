import 'dotenv/config';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { createPool } from './db.js';
import { migrate } from './migrate.js';

let config: ReturnType<typeof loadConfig>;
try {
  config = loadConfig();
} catch (err) {
  console.error((err as Error).message); // mensagem clara, sem stack trace
  process.exit(1);
}
const db = createPool(config.DATABASE_URL, config.DATABASE_SSL);

if (config.MIGRATE_ON_START) {
  const ran = await migrate(db);
  console.log(JSON.stringify({ level: 'info', msg: 'migrações', aplicadas: ran }));
}

const app = createApp({ db, config });
const server = app.listen(config.PORT, () => {
  console.log(JSON.stringify({ level: 'info', msg: 'API no ar', port: config.PORT, env: config.NODE_ENV }));
});

// Encerramento limpo: para de aceitar conexões, deixa terminar as em andamento e fecha o banco.
let closing = false;
async function shutdown(signal: string) {
  if (closing) return;
  closing = true;
  console.log(JSON.stringify({ level: 'info', msg: 'encerrando', signal }));
  const force = setTimeout(() => process.exit(1), 10_000);
  force.unref();
  server.close(async () => {
    await db.end().catch(() => undefined);
    process.exit(0);
  });
}
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
