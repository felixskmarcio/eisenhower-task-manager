import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, signToken, userIdOf } from '../auth.js';
import type { Config } from '../config.js';
import type { Db } from '../db.js';
import { ah, HttpError } from '../errors.js';
import { verifyGoogleIdToken } from '../google.js';
import { dummyHash, hashPassword, needsRehash, verifyPassword } from '../passwords.js';
import { audit } from '../repositories/audit.js';

export type AuthConfig = Pick<Config, 'JWT_SECRET' | 'JWT_ISSUER' | 'JWT_AUDIENCE' | 'GOOGLE_CLIENT_ID'> & Partial<Pick<Config, 'ALLOW_REGISTRATION'>>;

const ACCESS_TTL_S = 15 * 60;
const REFRESH_TTL_DAYS = 30;

const email = z.string().trim().toLowerCase().email().max(254);
// 72 bytes é o limite do bcrypt dos hashes importados; 128 caracteres evita DoS por senha gigante.
const password = z.string().min(8, 'A senha precisa ter pelo menos 8 caracteres').max(128);

const registerSchema = z.object({ email, password, nome: z.string().trim().min(1).max(120).optional() }).strict();
const googleLoginSchema = z.object({ idToken: z.string().min(20).max(4096) }).strict();
const loginSchema = z.object({ email, password: z.string().min(1).max(128) }).strict();
const refreshSchema = z.object({ refreshToken: z.string().min(20).max(200) }).strict();
const changePasswordSchema = z.object({ currentPassword: z.string().min(1).max(128), newPassword: password }).strict();

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

interface UserRow {
  id: string;
  nome: string | null;
  email: string | null;
  role: string;
  active: boolean;
}

async function issueSession(db: Db, config: AuthConfig, user: UserRow) {
  const refreshToken = randomBytes(32).toString('base64url');
  await db.query(`INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, now() + ($3 || ' days')::interval)`, [
    user.id,
    sha256(refreshToken),
    String(REFRESH_TTL_DAYS),
  ]);
  return {
    accessToken: signToken(config, user.id, ACCESS_TTL_S),
    refreshToken,
    expiresIn: ACCESS_TTL_S,
    user: { id: user.id, email: user.email, nome: user.nome, role: user.role },
  };
}

const getUser = async (db: Db, id: string): Promise<UserRow | undefined> =>
  (await db.query<UserRow>('SELECT id, nome, email, role, active FROM profiles WHERE id = $1', [id])).rows[0];

const invalidLogin = () => new HttpError(401, 'E-mail ou senha incorretos', 'invalid_credentials');

export function authRouter(db: Db, config: AuthConfig): Router {
  const r = Router();

  r.post(
    '/register',
    ah(async (req, res) => {
      if (config.ALLOW_REGISTRATION === false) throw new HttpError(403, 'Cadastro desativado', 'registration_disabled');
      const input = registerSchema.parse(req.body);
      const id = randomUUID();
      const hash = await hashPassword(input.password);
      try {
        await db.query('INSERT INTO credentials (user_id, email, password_hash) VALUES ($1, $2, $3)', [id, input.email, hash]);
      } catch (err) {
        if ((err as { code?: string }).code === '23505') throw new HttpError(409, 'E-mail já cadastrado', 'email_taken');
        throw err;
      }
      // role e active nunca vêm do cliente: todo cadastro novo é USER ativo.
      await db.query(`INSERT INTO profiles (id, nome, email, role, active) VALUES ($1, $2, $3, 'USER', true)`, [id, input.nome ?? null, input.email]);
      const user = (await getUser(db, id))!;
      await audit(db, req, { userId: id, action: 'CREATE', table: 'credentials', recordId: id });
      res.status(201).json(await issueSession(db, config, user));
    }),
  );

  // Login/cadastro via Google, sem depender do Firebase: o cliente manda o id_token que o
  // Google Identity Services devolveu no navegador; aqui só verificamos a assinatura dele.
  r.post(
    '/google',
    ah(async (req, res) => {
      if (!config.GOOGLE_CLIENT_ID) throw new HttpError(501, 'Login com Google não configurado', 'google_not_configured');
      const { idToken } = googleLoginSchema.parse(req.body);
      const identity = await verifyGoogleIdToken(idToken, config.GOOGLE_CLIENT_ID).catch(() => {
        throw new HttpError(401, 'Token do Google inválido', 'invalid_google_token');
      });

      let link = (await db.query<{ user_id: string }>('SELECT user_id FROM google_identities WHERE google_sub = $1', [identity.sub])).rows[0];

      if (!link) {
        // Sem vínculo ainda: se já existe um perfil com este e-mail (confirmado pelo Google),
        // associa a conta Google a ele em vez de criar um perfil duplicado.
        // Nunca vincula a uma conta com senha: o e-mail do cadastro não é verificado, então outra
        // pessoa pode ter criado a conta com este endereço e continuaria entrando nela.
        if (identity.emailVerified) {
          const withPassword = await db.query(
            `SELECT 1 FROM credentials c LEFT JOIN profiles p ON p.id = c.user_id
             WHERE lower(c.email) = $1 OR lower(p.email) = $1 LIMIT 1`,
            [identity.email],
          );
          if (withPassword.rows.length) {
            throw new HttpError(409, 'Já existe uma conta com este e-mail. Entre com e-mail e senha.', 'password_account_exists');
          }
        }
        const existing = identity.emailVerified
          ? (await db.query<{ id: string }>('SELECT id FROM profiles WHERE lower(email) = $1 LIMIT 1', [identity.email])).rows[0]
          : undefined;
        const userId = existing?.id ?? randomUUID();
        if (!existing) {
          if (config.ALLOW_REGISTRATION === false) throw new HttpError(403, 'Cadastro desativado', 'registration_disabled');
          await db.query(`INSERT INTO profiles (id, nome, email, role, active) VALUES ($1, $2, $3, 'USER', true)`, [userId, identity.nome, identity.email]);
        }
        await db.query('INSERT INTO google_identities (user_id, google_sub, email) VALUES ($1, $2, $3)', [userId, identity.sub, identity.email]);
        link = { user_id: userId };
      }

      const user = await getUser(db, link.user_id);
      if (!user) throw new HttpError(401, 'Conta não encontrada', 'invalid_credentials');
      if (!user.active) throw new HttpError(403, 'Conta desativada', 'forbidden');
      res.json(await issueSession(db, config, user));
    }),
  );

  r.post(
    '/login',
    ah(async (req, res) => {
      const input = loginSchema.parse(req.body);
      const cred = (await db.query<{ user_id: string; password_hash: string }>('SELECT user_id, password_hash FROM credentials WHERE lower(email) = $1', [input.email])).rows[0];
      // Sem usuário, verifica contra um hash descartável: o tempo de resposta não revela se o e-mail existe.
      const ok = await verifyPassword(input.password, cred?.password_hash ?? (await dummyHash()));
      if (!cred || !ok) throw invalidLogin();
      const user = await getUser(db, cred.user_id);
      if (!user) throw invalidLogin();
      if (!user.active) throw new HttpError(403, 'Conta desativada', 'forbidden');
      if (needsRehash(cred.password_hash)) {
        await db.query('UPDATE credentials SET password_hash = $1, updated_at = now() WHERE user_id = $2', [await hashPassword(input.password), cred.user_id]);
      }
      res.json(await issueSession(db, config, user));
    }),
  );

  // Rotação: cada refresh token vale uma vez. Reapresentar um já usado indica roubo, então
  // todas as sessões do usuário são encerradas.
  r.post(
    '/refresh',
    ah(async (req, res) => {
      const { refreshToken } = refreshSchema.parse(req.body);
      const hash = sha256(refreshToken);
      const claimed = (
        await db.query<{ user_id: string }>(
          'UPDATE refresh_tokens SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > now() RETURNING user_id',
          [hash],
        )
      ).rows[0];
      if (!claimed) {
        const reused = (await db.query<{ user_id: string }>('SELECT user_id FROM refresh_tokens WHERE token_hash = $1 AND revoked_at IS NOT NULL', [hash])).rows[0];
        if (reused) await db.query('UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [reused.user_id]);
        throw new HttpError(401, 'Sessão expirada', 'invalid_refresh');
      }
      const user = await getUser(db, claimed.user_id);
      if (!user) throw new HttpError(401, 'Sessão expirada', 'invalid_refresh');
      if (!user.active) throw new HttpError(403, 'Conta desativada', 'forbidden');
      res.json(await issueSession(db, config, user));
    }),
  );

  r.post(
    '/logout',
    ah(async (req, res) => {
      const { refreshToken } = refreshSchema.parse(req.body);
      await db.query('UPDATE refresh_tokens SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL', [sha256(refreshToken)]);
      res.status(204).end();
    }),
  );

  r.post(
    '/password',
    requireAuth(config),
    ah(async (req, res) => {
      const userId = userIdOf(req);
      const input = changePasswordSchema.parse(req.body);
      const user = await getUser(db, userId);
      if (user && !user.active) throw new HttpError(403, 'Conta desativada', 'forbidden');
      const cred = (await db.query<{ password_hash: string }>('SELECT password_hash FROM credentials WHERE user_id = $1', [userId])).rows[0];
      if (!cred || !(await verifyPassword(input.currentPassword, cred.password_hash))) {
        throw new HttpError(401, 'Senha atual incorreta', 'invalid_credentials');
      }
      await db.query('UPDATE credentials SET password_hash = $1, updated_at = now() WHERE user_id = $2', [await hashPassword(input.newPassword), userId]);
      // Trocar a senha encerra todas as sessões; o cliente precisa entrar de novo.
      await db.query('UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [userId]);
      await audit(db, req, { userId, action: 'UPDATE', table: 'credentials', recordId: userId });
      res.status(204).end();
    }),
  );

  return r;
}
