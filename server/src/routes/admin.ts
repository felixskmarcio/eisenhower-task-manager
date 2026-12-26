import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { userIdOf } from '../auth.js';
import type { Db } from '../db.js';
import { ah, HttpError, notFound } from '../errors.js';
import { hashPassword } from '../passwords.js';
import { audit } from '../repositories/audit.js';
import { adminUpdateProfile, getProfile, listProfiles } from '../repositories/profiles.js';
import { adminCreateUserSchema, adminListQuerySchema, adminResetPasswordSchema, adminUpdateUserSchema, userIdParam } from '../schemas.js';

/** Montado atrás de requireAuth + requireAdmin. */
export function adminRouter(db: Db): Router {
  const r = Router();

  r.get(
    '/users',
    ah(async (req, res) => {
      const q = adminListQuerySchema.parse(req.query);
      const { items, total } = await listProfiles(db, {
        role: q.role,
        active: q.active === undefined ? undefined : q.active === 'true',
        q: q.q || undefined,
        limit: q.limit,
        offset: q.offset,
      });
      res.json({ items, total, limit: q.limit, offset: q.offset });
    }),
  );

  // Cria conta e credencial de uma vez: o admin cadastra alguém sem precisar que a pessoa
  // passe pela tela pública de /api/auth/register (que pode estar desligada).
  r.post(
    '/users',
    ah(async (req, res) => {
      const adminId = userIdOf(req);
      const input = adminCreateUserSchema.parse(req.body);
      const id = randomUUID();
      const hash = await hashPassword(input.password);
      try {
        await db.query('INSERT INTO credentials (user_id, email, password_hash) VALUES ($1, $2, $3)', [id, input.email, hash]);
      } catch (err) {
        if ((err as { code?: string }).code === '23505') throw new HttpError(409, 'E-mail já cadastrado', 'email_taken');
        throw err;
      }
      await db.query('INSERT INTO profiles (id, nome, email, role, active) VALUES ($1, $2, $3, $4, true)', [id, input.nome, input.email, input.role]);
      const profile = await getProfile(db, id);
      await audit(db, req, { userId: adminId, action: 'CREATE', table: 'profiles', recordId: id });
      res.status(201).json(profile);
    }),
  );

  r.patch(
    '/users/:id',
    ah(async (req, res) => {
      const adminId = userIdOf(req);
      const targetId = userIdParam.parse(req.params.id);
      const patch = adminUpdateUserSchema.parse(req.body);

      // Evita que o único administrador se tranque para fora do sistema.
      if (targetId === adminId && (patch.role === 'USER' || patch.active === false)) {
        throw new HttpError(409, 'Você não pode rebaixar nem desativar a si mesmo', 'conflict');
      }

      const before = await getProfile(db, targetId);
      if (!before) throw notFound('Usuário');
      const after = await adminUpdateProfile(db, targetId, patch);
      if (!after) throw notFound('Usuário');
      await audit(db, req, { userId: adminId, action: 'UPDATE', table: 'profiles', recordId: targetId, oldData: { ...before, foto_url: undefined }, newData: { ...after, foto_url: undefined } });
      res.json(after);
    }),
  );

  // Redefine a senha de quem esqueceu (não há recuperação por e-mail). Encerra as sessões
  // ativas da pessoa, para que a senha antiga deixe de valer em qualquer aparelho.
  r.post(
    '/users/:id/password',
    ah(async (req, res) => {
      const adminId = userIdOf(req);
      const targetId = userIdParam.parse(req.params.id);
      const { password } = adminResetPasswordSchema.parse(req.body);
      const target = await getProfile(db, targetId);
      if (!target) throw notFound('Usuário');
      const hash = await hashPassword(password);
      const done = await db.query('UPDATE credentials SET password_hash = $1 WHERE user_id = $2', [hash, targetId]);
      if (!done.rowCount) throw notFound('Credencial do usuário');
      await db.query('DELETE FROM refresh_tokens WHERE user_id = $1', [targetId]);
      await audit(db, req, { userId: adminId, action: 'UPDATE', table: 'credentials', recordId: targetId });
      res.status(204).end();
    }),
  );

  // Exclui o perfil, as credenciais e as sessões ativas. As tarefas do usuário NÃO são
  // apagadas (sem FK de propósito, ver migrations/001_init.sql): ficam órfãs, não perdidas.
  r.delete(
    '/users/:id',
    ah(async (req, res) => {
      const adminId = userIdOf(req);
      const targetId = userIdParam.parse(req.params.id);
      if (targetId === adminId) throw new HttpError(409, 'Você não pode excluir a própria conta', 'conflict');

      const before = await getProfile(db, targetId);
      if (!before) throw notFound('Usuário');

      await db.query('DELETE FROM refresh_tokens WHERE user_id = $1', [targetId]);
      await db.query('DELETE FROM credentials WHERE user_id = $1', [targetId]);
      // Sem isto, a conta Google ficaria presa a um perfil que não existe e nunca mais entraria.
      await db.query('DELETE FROM google_identities WHERE user_id = $1', [targetId]);
      await db.query('DELETE FROM profiles WHERE id = $1', [targetId]);

      await audit(db, req, { userId: adminId, action: 'DELETE', table: 'profiles', recordId: targetId, oldData: { ...before, foto_url: undefined } });
      res.status(204).end();
    }),
  );

  return r;
}
