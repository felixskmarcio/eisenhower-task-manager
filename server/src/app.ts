import cors from 'cors';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { requireAdmin, requireAuth, userIdOf } from './auth.js';
import path from 'node:path';
import type { Config } from './config.js';
import type { Db } from './db.js';
import { ah, errorHandler, HttpError } from './errors.js';
import { adminRouter } from './routes/admin.js';
import { authRouter } from './routes/auth.js';
import { profileRouter } from './routes/profile.js';
import { tagsRouter } from './routes/tags.js';
import { tasksRouter } from './routes/tasks.js';
import { ensureUploadsDir } from './uploads.js';

export interface AppDeps {
  db: Db;
  config: Pick<Config, 'CORS_ORIGINS' | 'TRUST_PROXY' | 'JWT_SECRET' | 'JWT_ISSUER' | 'JWT_AUDIENCE' | 'UPLOADS_DIR' | 'GOOGLE_CLIENT_ID'> & Partial<Pick<Config, 'ALLOW_REGISTRATION'>>;
  /** Desligue só em testes. */
  rateLimit?: boolean;
}

export function createApp({ db, config, rateLimit: limitEnabled = true }: AppDeps): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.TRUST_PROXY);

  app.use(helmet());
  app.use(
    cors({
      origin(origin, cb) {
        // Sem Origin = chamada servidor-a-servidor ou curl: o CORS não se aplica.
        if (!origin || config.CORS_ORIGINS.includes(origin)) return cb(null, true);
        cb(null, false);
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      allowedHeaders: ['Authorization', 'Content-Type'],
      maxAge: 600,
    }),
  );
  // A foto de perfil agora vai por multipart (ver routes/profile.ts), não mais embutida no
  // JSON: o corpo JSON não precisa mais ser grande.
  app.use(express.json({ limit: '256kb' }));

  // Fotos de perfil: pasta pública, sem autenticação (como a maioria dos apps trata avatar).
  // O nome do arquivo é um UUID aleatório (ver uploads.ts), então não dá para listar ou
  // adivinhar a foto de outra pessoa a partir do id dela.
  void ensureUploadsDir(config.UPLOADS_DIR);
  app.use('/uploads', express.static(config.UPLOADS_DIR, { maxAge: '7d', index: false, dotfiles: 'ignore', setHeaders: (res) => res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin') }));

  app.get(
    '/health',
    ah(async (_req, res) => {
      try {
        await db.query('SELECT 1');
        res.json({ status: 'ok' });
      } catch {
        res.status(503).json({ status: 'unavailable' });
      }
    }),
  );

  // Rotas públicas de login. Limite por IP bem mais apertado que o da API (força bruta de senha).
  const authRoutes = express.Router();
  if (limitEnabled) {
    authRoutes.use(rateLimit({ windowMs: 15 * 60_000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'rate_limited', message: 'Muitas tentativas. Tente novamente mais tarde.' } }));
  }
  authRoutes.use(authRouter(db, config));
  app.use('/api/auth', authRoutes);

  const api = express.Router();

  if (limitEnabled) {
    api.use(rateLimit({ windowMs: 15 * 60_000, limit: 600, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'rate_limited', message: 'Muitas requisições' } }));
  }

  api.use(requireAuth(config));

  if (limitEnabled) {
    // Escritas: limite por usuário, não por IP (vários usuários podem dividir um IP).
    api.use(
      rateLimit({
        windowMs: 60_000,
        limit: 120,
        standardHeaders: 'draft-7',
        legacyHeaders: false,
        skip: (req) => req.method === 'GET',
        keyGenerator: (req) => `u:${req.auth?.userId ?? req.ip ?? 'anon'}`,
        message: { error: 'rate_limited', message: 'Muitas requisições' },
      }),
    );
  }

  // Usuário desativado pelo administrador perde o acesso mesmo com token ainda válido.
  api.use(
    ah(async (req: Request, _res: Response, next: NextFunction) => {
      const { rows } = await db.query<{ active: boolean }>('SELECT active FROM profiles WHERE id = $1', [userIdOf(req)]);
      if (rows[0] && !rows[0].active) throw new HttpError(403, 'Conta desativada', 'forbidden');
      next();
    }),
  );

  api.use('/tasks', tasksRouter(db));
  api.use('/tags', tagsRouter(db));
  api.use('/profile', profileRouter(db, config.UPLOADS_DIR));
  api.use('/admin', requireAdmin(db), adminRouter(db));

  app.use('/api', api);

  app.use((_req, res) => {
    res.status(404).json({ error: 'not_found', message: 'Rota não encontrada' });
  });
  app.use(errorHandler);
  return app;
}
