import { PGlite } from '@electric-sql/pglite';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { signToken } from '../src/auth.js';
import type { Db } from '../src/db.js';
import { migrate } from '../src/migrate.js';

export const testConfig = {
  CORS_ORIGINS: ['http://localhost:5000'],
  TRUST_PROXY: 0,
  JWT_SECRET: 'segredo-de-teste-com-mais-de-32-caracteres!!',
  JWT_ISSUER: 'task-eagle-eye',
  JWT_AUDIENCE: 'task-eagle-eye-app',
  GOOGLE_CLIENT_ID: undefined,
  // Só para satisfazer o tipo nos testes que montam a app sem passar por createTestApp
  // (eles não mexem com upload de foto). createTestApp usa uma pasta própria por chamada.
  UPLOADS_DIR: path.join(tmpdir(), 'task-eagle-eye-test-uploads-default'),
};

/** Postgres de verdade (PGlite, em memória) atrás da mesma interface Db da produção. */
export async function createTestDb(): Promise<Db> {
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
  return db;
}

export async function createTestApp(opts: { rateLimit?: boolean; googleClientId?: string } = {}) {
  const db = await createTestDb();
  // Pasta isolada por chamada: testes de foto não se pisam, e dá para checar o conteúdo
  // do disco sem interferência de outros testes rodando em paralelo.
  const uploadsDir = await mkdtemp(path.join(tmpdir(), 'task-eagle-eye-uploads-'));
  const app = createApp({
    db,
    config: { ...testConfig, UPLOADS_DIR: uploadsDir, GOOGLE_CLIENT_ID: opts.googleClientId },
    rateLimit: opts.rateLimit ?? false,
  });
  return { app, db, uploadsDir };
}

export const bearer = (userId: string, expiresInSeconds?: number) => `Bearer ${signToken(testConfig, userId, expiresInSeconds)}`;

export const USER_A = 'user-a-0000000001';
export const USER_B = 'user-b-0000000002';
export const ADMIN = 'admin-0000000000001';

/** Token com algoritmo "none": o ataque clássico que a API precisa recusar. */
export function unsignedToken(userId: string): string {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: userId, iss: testConfig.JWT_ISSUER, aud: testConfig.JWT_AUDIENCE, exp: Math.floor(Date.now() / 1000) + 600 })}.`;
}

export const signWith = (secret: string, claims: object) => jwt.sign(claims, secret, { algorithm: 'HS256' });
