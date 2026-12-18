import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { Config } from './config.js';
import type { Db } from './db.js';
import { HttpError } from './errors.js';

declare module 'express-serve-static-core' {
  interface Request {
    /** Preenchido por requireAuth. */
    auth?: { userId: string };
  }
}

/** Retorna o id do usuário autenticado. Só chamar em rotas atrás de requireAuth. */
export function userIdOf(req: Request): string {
  if (!req.auth) throw new HttpError(401, 'Não autenticado', 'unauthenticated');
  return req.auth.userId;
}

export function signToken(config: Pick<Config, 'JWT_SECRET' | 'JWT_ISSUER' | 'JWT_AUDIENCE'>, userId: string, expiresInSeconds = 15 * 60): string {
  return jwt.sign({}, config.JWT_SECRET, {
    algorithm: 'HS256',
    subject: userId,
    issuer: config.JWT_ISSUER,
    audience: config.JWT_AUDIENCE,
    expiresIn: expiresInSeconds,
  });
}

/**
 * Exige `Authorization: Bearer <jwt>`. O token só vale se for HS256 (nunca "none" ou
 * outro algoritmo), com o issuer/audience esperados e dentro da validade. O id do
 * usuário vem SEMPRE do token (sub), nunca do corpo ou da URL.
 */
export const requireAuth =
  (config: Pick<Config, 'JWT_SECRET' | 'JWT_ISSUER' | 'JWT_AUDIENCE'>) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    const header = req.header('authorization') ?? '';
    const match = /^Bearer ([A-Za-z0-9._~+/-]+=*)$/.exec(header);
    if (!match?.[1]) return next(new HttpError(401, 'Token ausente', 'unauthenticated'));
    try {
      const payload = jwt.verify(match[1], config.JWT_SECRET, {
        algorithms: ['HS256'],
        issuer: config.JWT_ISSUER,
        audience: config.JWT_AUDIENCE,
      });
      const sub = typeof payload === 'object' ? payload.sub : undefined;
      if (typeof sub !== 'string' || sub.length === 0 || sub.length > 128) throw new Error('sub inválido');
      req.auth = { userId: sub };
      next();
    } catch {
      next(new HttpError(401, 'Token inválido ou expirado', 'unauthenticated'));
    }
  };

/** Exige perfil ativo com role ADM. A role é lida do banco a cada chamada, não do token. */
export const requireAdmin =
  (db: Db) =>
  async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const { rows } = await db.query<{ role: string; active: boolean }>('SELECT role, active FROM profiles WHERE id = $1', [userIdOf(req)]);
      const p = rows[0];
      if (!p || !p.active || p.role !== 'ADM') throw new HttpError(403, 'Acesso restrito a administradores', 'forbidden');
      next();
    } catch (err) {
      next(err);
    }
  };
