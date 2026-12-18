import { Router } from 'express';
import { userIdOf } from '../auth.js';
import type { Db } from '../db.js';
import { ah, HttpError, notFound } from '../errors.js';
import { audit } from '../repositories/audit.js';
import { getProfile, upsertOwnProfile } from '../repositories/profiles.js';
import { upsertProfileSchema } from '../schemas.js';
import { deletePhotoFile, photoUpload, processPhoto, savePhoto } from '../uploads.js';

// não grava a foto na trilha de auditoria: antes era uma data URL enorme, agora é só um
// caminho curto, mas continua sem necessidade de guardar no histórico.
const slim = (p: Awaited<ReturnType<typeof getProfile>>) => (p ? { ...p, foto_url: p.foto_url ? '[foto]' : null } : null);

export function profileRouter(db: Db, uploadsDir: string): Router {
  const r = Router();

  r.get(
    '/',
    ah(async (req, res) => {
      const profile = await getProfile(db, userIdOf(req));
      if (!profile) throw notFound('Perfil');
      res.json(profile);
    }),
  );

  // Cria o perfil no primeiro acesso ou atualiza nome e/ou e-mail. Idempotente.
  // foto_url só aceita null aqui (remover): para trocar a foto, use POST /photo.
  r.put(
    '/',
    ah(async (req, res) => {
      const userId = userIdOf(req);
      const input = upsertProfileSchema.parse(req.body);
      const before = await getProfile(db, userId);
      if (input.foto_url === null && before?.foto_url) await deletePhotoFile(uploadsDir, before.foto_url);
      const profile = await upsertOwnProfile(db, userId, input);
      await audit(db, req, {
        userId,
        action: before ? 'UPDATE' : 'CREATE',
        table: 'profiles',
        recordId: userId,
        oldData: slim(before),
        newData: slim(profile),
      });
      res.status(before ? 200 : 201).json(profile);
    }),
  );

  // Upload da foto de perfil (fase 4): multipart, campo "photo". Substitui o arquivo
  // anterior, se houver. Precisa que o perfil já exista (passe por PUT / antes, na prática
  // o front sempre faz isso no primeiro login).
  r.post(
    '/photo',
    photoUpload.single('photo'),
    ah(async (req, res) => {
      const userId = userIdOf(req);
      if (!req.file) throw new HttpError(400, 'Envie um arquivo no campo "photo"', 'missing_file');
      const before = await getProfile(db, userId);
      if (!before) throw notFound('Perfil');

      const processed = await processPhoto(req.file.buffer);
      const publicPath = await savePhoto(uploadsDir, processed);
      const profile = await upsertOwnProfile(db, userId, { foto_url: publicPath });
      await deletePhotoFile(uploadsDir, before.foto_url);

      await audit(db, req, { userId, action: 'UPDATE', table: 'profiles', recordId: userId, oldData: slim(before), newData: slim(profile) });
      res.json(profile);
    }),
  );

  r.delete(
    '/photo',
    ah(async (req, res) => {
      const userId = userIdOf(req);
      const before = await getProfile(db, userId);
      if (!before) throw notFound('Perfil');
      const profile = await upsertOwnProfile(db, userId, { foto_url: null });
      await deletePhotoFile(uploadsDir, before.foto_url);
      await audit(db, req, { userId, action: 'UPDATE', table: 'profiles', recordId: userId, oldData: slim(before), newData: slim(profile) });
      res.json(profile);
    }),
  );

  return r;
}
