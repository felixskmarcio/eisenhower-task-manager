import type { Db } from '../db.js';

export interface TaskRow {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  urgency: number | null;
  importance: number | null;
  quadrant: number | null;
  completed: boolean;
  completed_at: Date | null;
  start_date: Date | null;
  due_date: Date | null;
  tags: string[];
  time_spent: number;
  created_at: Date;
  updated_at: Date;
}

export type TaskInput = Partial<
  Pick<TaskRow, 'title' | 'description' | 'urgency' | 'importance' | 'quadrant' | 'completed' | 'tags' | 'time_spent'> & {
    start_date: string | null;
    due_date: string | null;
  }
>;

const COLUMNS = 'id, user_id, title, description, urgency, importance, quadrant, completed, completed_at, start_date, due_date, tags, time_spent, created_at, updated_at';

// Nomes de coluna entram no SQL, então só passam os que estão nesta lista fixa.
// Os VALORES sempre vão como parâmetros ($n).
const WRITABLE = ['title', 'description', 'urgency', 'importance', 'quadrant', 'completed', 'start_date', 'due_date', 'tags', 'time_spent'] as const;
type Writable = (typeof WRITABLE)[number];

function pick(input: TaskInput): [Writable, unknown][] {
  return WRITABLE.filter((k) => input[k] !== undefined).map((k) => [k, input[k]]);
}

export async function listTasks(db: Db, userId: string): Promise<TaskRow[]> {
  const { rows } = await db.query<TaskRow>(`SELECT ${COLUMNS} FROM tasks WHERE user_id = $1 ORDER BY created_at DESC, id`, [userId]);
  return rows;
}

export async function getTask(db: Db, id: string, userId: string): Promise<TaskRow | null> {
  const { rows } = await db.query<TaskRow>(`SELECT ${COLUMNS} FROM tasks WHERE id = $1 AND user_id = $2`, [id, userId]);
  return rows[0] ?? null;
}

export async function createTask(db: Db, userId: string, input: TaskInput & { title: string; id?: string }): Promise<TaskRow> {
  const fields = pick(input);
  const cols = ['user_id', ...fields.map(([k]) => k)];
  const params: unknown[] = [userId, ...fields.map(([, v]) => v)];
  if (input.id !== undefined) {
    cols.push('id');
    params.push(input.id);
  }
  const placeholders = params.map((_, i) => `$${i + 1}`);
  if (input.completed === true) {
    cols.push('completed_at');
    placeholders.push('now()');
  }
  const { rows } = await db.query<TaskRow>(`INSERT INTO tasks (${cols.join(', ')}) VALUES (${placeholders.join(', ')}) RETURNING ${COLUMNS}`, params);
  return rows[0]!;
}

/** Atualiza só se a tarefa for do usuário. Retorna null quando não existe ou é de outro usuário. */
export async function updateTask(db: Db, id: string, userId: string, patch: TaskInput): Promise<TaskRow | null> {
  const fields = pick(patch);
  const sets = fields.map(([k], i) => `${k} = $${i + 3}`);
  if (patch.completed === true) sets.push('completed_at = COALESCE(completed_at, now())');
  if (patch.completed === false) sets.push('completed_at = NULL');
  sets.push('updated_at = now()');
  const { rows } = await db.query<TaskRow>(`UPDATE tasks SET ${sets.join(', ')} WHERE id = $1 AND user_id = $2 RETURNING ${COLUMNS}`, [
    id,
    userId,
    ...fields.map(([, v]) => v),
  ]);
  return rows[0] ?? null;
}

export async function deleteTask(db: Db, id: string, userId: string): Promise<TaskRow | null> {
  const { rows } = await db.query<TaskRow>(`DELETE FROM tasks WHERE id = $1 AND user_id = $2 RETURNING ${COLUMNS}`, [id, userId]);
  return rows[0] ?? null;
}
