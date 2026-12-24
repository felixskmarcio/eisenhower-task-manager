import { PGlite } from '@electric-sql/pglite';
import express from 'express';
import { createApp } from '../src/app.js';
import { signToken } from '../src/auth.js';
import type { Db } from '../src/db.js';
import { migrate } from '../src/migrate.js';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

/**
 * API de DESENVOLVIMENTO e testes de ponta a ponta: Postgres em memória (PGlite), nenhum
 * dado persiste e não precisa de Docker. NUNCA use em produção; por isso ela recusa subir
 * com NODE_ENV=production.
 *
 * Também expõe POST /dev/token {"userId": "..."} para gerar tokens, porque o login próprio
 * só existe na fase 3. Essa rota existe só aqui, não na API real.
 *
 * Uso: npm run dev:memory           (porta 3199; mude com PORT=...)
 *      CORS_ORIGINS=http://127.0.0.1:5199 npm run dev:memory
 */
if (process.env.NODE_ENV === 'production') {
  console.error('dev-pglite recusa rodar com NODE_ENV=production.');
  process.exit(1);
}

// Fotos: por padrão numa pasta temporária nova a cada execução (os dados aqui são
// descartáveis de qualquer jeito, por causa do PGlite). Para persistir entre reinícios
// durante o desenvolvimento, defina UPLOADS_DIR.
const uploadsDir = process.env.UPLOADS_DIR ?? (await mkdtemp(path.join(tmpdir(), 'task-eagle-eye-dev-uploads-')));

const config = {
  CORS_ORIGINS: (process.env.CORS_ORIGINS ?? 'http://localhost:5000,http://127.0.0.1:5000').split(',').map((s) => s.trim()),
  TRUST_PROXY: 0,
  JWT_SECRET: 'segredo-apenas-de-desenvolvimento-nao-usar-em-producao',
  JWT_ISSUER: 'task-eagle-eye',
  JWT_AUDIENCE: 'task-eagle-eye-app',
  UPLOADS_DIR: uploadsDir,
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
};

const pg = new PGlite();
const db: Db = {
  async query<T>(text: string, params?: unknown[]) {
    const r = await pg.query(text, params as unknown[] | undefined);
    return { rows: r.rows as T[], rowCount: r.affectedRows ?? r.rows.length };
  },
  async exec(sql: string) {
    await pg.exec(sql);
  },
  async end() {
    await pg.close();
  },
};
await migrate(db);

const root = express();
root.use((req, res, next) => {
  // O mesmo CORS da API vale para a rota de desenvolvimento.
  const origin = req.header('origin');
  if (origin && config.CORS_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  }
  if (req.method === 'OPTIONS') return void res.status(204).end();
  next();
});
root.post('/dev/token', express.json(), (req, res) => {
  const userId = typeof req.body?.userId === 'string' ? req.body.userId : '';
  if (!userId || userId.length > 128) return void res.status(400).json({ error: 'userId obrigatório' });
  res.json({ token: signToken(config, userId, 60 * 60) });
});
// Só em dev: promove um usuário a ADM direto no banco em memória, para testes de ponta a
// ponta do painel de administração sem precisar de acesso a SQL.
root.post('/dev/promote-admin', express.json(), async (req, res) => {
  const userId = typeof req.body?.userId === 'string' ? req.body.userId : '';
  if (!userId) return void res.status(400).json({ error: 'userId obrigatório' });
  const { rowCount } = await db.query('UPDATE profiles SET role = $1 WHERE id = $2', ['ADM', userId]);
  if (!rowCount) return void res.status(404).json({ error: 'Usuário não encontrado' });
  res.status(204).end();
});

root.use(createApp({ db, config, rateLimit: false }));

const port = Number(process.env.PORT ?? 3199);
root.listen(port, '127.0.0.1', () => {
  console.log(JSON.stringify({ level: 'info', msg: 'API em memória (DEV) no ar', url: `http://127.0.0.1:${port}` }));
});
