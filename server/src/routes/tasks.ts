import { Router } from 'express';
import { userIdOf } from '../auth.js';
import type { Db } from '../db.js';
import { ah, HttpError, notFound } from '../errors.js';
import { audit } from '../repositories/audit.js';
import { createTask, deleteTask, getTask, listTasks, updateTask } from '../repositories/tasks.js';
import { createTaskSchema, updateTaskSchema, uuidParam } from '../schemas.js';

/** Todas as rotas filtram por user_id = usuário do token: ninguém lê ou altera tarefa de outro. */
export function tasksRouter(db: Db): Router {
  const r = Router();

  r.get(
    '/',
    ah(async (req, res) => {
      res.json({ items: await listTasks(db, userIdOf(req)) });
    }),
  );

  r.post(
    '/',
    ah(async (req, res) => {
      const userId = userIdOf(req);
      const input = createTaskSchema.parse(req.body);
      let task;
      try {
        task = await createTask(db, userId, input);
      } catch (err) {
        // 23505 = violação de unicidade: já existe uma tarefa com esse id
        if ((err as { code?: string }).code === '23505') throw new HttpError(409, 'Já existe uma tarefa com esse identificador', 'conflict');
        throw err;
      }
      await audit(db, req, { userId, action: 'CREATE', table: 'tasks', recordId: task.id, newData: task });
      res.status(201).json(task);
    }),
  );

  r.get(
    '/:id',
    ah(async (req, res) => {
      const task = await getTask(db, uuidParam.parse(req.params.id), userIdOf(req));
      if (!task) throw notFound('Tarefa');
      res.json(task);
    }),
  );

  r.patch(
    '/:id',
    ah(async (req, res) => {
      const userId = userIdOf(req);
      const id = uuidParam.parse(req.params.id);
      const patch = updateTaskSchema.parse(req.body);
      const before = await getTask(db, id, userId);
      if (!before) {
        await audit(db, req, { userId, action: 'ACCESS_DENIED', table: 'tasks', recordId: id });
        throw notFound('Tarefa');
      }
      const task = await updateTask(db, id, userId, patch);
      if (!task) throw notFound('Tarefa');
      await audit(db, req, { userId, action: 'UPDATE', table: 'tasks', recordId: id, oldData: before, newData: task });
      res.json(task);
    }),
  );

  r.delete(
    '/:id',
    ah(async (req, res) => {
      const userId = userIdOf(req);
      const id = uuidParam.parse(req.params.id);
      const removed = await deleteTask(db, id, userId);
      if (!removed) {
        await audit(db, req, { userId, action: 'ACCESS_DENIED', table: 'tasks', recordId: id });
        throw notFound('Tarefa');
      }
      await audit(db, req, { userId, action: 'DELETE', table: 'tasks', recordId: id, oldData: removed });
      res.status(204).end();
    }),
  );

  return r;
}
