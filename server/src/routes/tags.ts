import { Router } from 'express';
import { userIdOf } from '../auth.js';
import type { Db } from '../db.js';
import { ah, HttpError } from '../errors.js';
import { deleteTag, getLibrary, initLibrary, MAX_TAGS, upsertTag } from '../repositories/tags.js';
import { initTagsSchema, tagBodySchema, tagIdParam } from '../schemas.js';

/** Tags são sempre do usuário do token. */
export function tagsRouter(db: Db): Router {
  const r = Router();

  r.get(
    '/',
    ah(async (req, res) => {
      res.json(await getLibrary(db, userIdOf(req)));
    }),
  );

  r.post(
    '/init',
    ah(async (req, res) => {
      const userId = userIdOf(req);
      await initLibrary(db, userId, initTagsSchema.parse(req.body).items);
      res.json(await getLibrary(db, userId));
    }),
  );

  r.put(
    '/:id',
    ah(async (req, res) => {
      const tag = { id: tagIdParam.parse(req.params.id), ...tagBodySchema.parse(req.body) };
      if (!(await upsertTag(db, userIdOf(req), tag))) {
        throw new HttpError(409, `Limite de ${MAX_TAGS} tags atingido`, 'conflict');
      }
      res.json(tag);
    }),
  );

  r.delete(
    '/:id',
    ah(async (req, res) => {
      await deleteTag(db, userIdOf(req), tagIdParam.parse(req.params.id));
      res.status(204).end();
    }),
  );

  return r;
}
