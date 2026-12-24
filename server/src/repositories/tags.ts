import type { Db } from '../db.js';

export interface Tag {
  id: string;
  name: string;
  color: string;
  type: 'project' | 'context' | 'lifearea';
}

export const MAX_TAGS = 200;

export async function getLibrary(db: Db, userId: string): Promise<{ initialized: boolean; items: Tag[] }> {
  const lib = await db.query('SELECT 1 FROM tag_libraries WHERE user_id = $1', [userId]);
  const { rows } = await db.query<Tag>('SELECT id, name, color, type FROM tags WHERE user_id = $1 ORDER BY seq', [userId]);
  return { initialized: lib.rows.length > 0, items: rows };
}

/**
 * Grava a lista inicial, uma única vez por usuário. É um só comando SQL: ou marca e insere,
 * ou não faz nada (outro aparelho chegou antes).
 */
export async function initLibrary(db: Db, userId: string, items: Tag[]): Promise<void> {
  await db.query(
    `WITH lib AS (
       INSERT INTO tag_libraries (user_id) VALUES ($1) ON CONFLICT DO NOTHING RETURNING user_id
     )
     INSERT INTO tags (user_id, id, name, color, type)
     SELECT lib.user_id, t.id, t.name, t.color, t.type
     FROM lib, jsonb_to_recordset($2::jsonb) AS t(id text, name text, color text, type text)
     ON CONFLICT DO NOTHING`,
    [userId, JSON.stringify(items)],
  );
}

/** Cria ou altera. Devolve false quando criar passaria do limite de tags do usuário. */
export async function upsertTag(db: Db, userId: string, tag: Tag): Promise<boolean> {
  const { rows } = await db.query(
    `INSERT INTO tags (user_id, id, name, color, type)
     SELECT $1, $2, $3, $4, $5
     WHERE (SELECT count(*) FROM tags WHERE user_id = $1) < $6
        OR EXISTS (SELECT 1 FROM tags WHERE user_id = $1 AND id = $2)
     ON CONFLICT (user_id, id) DO UPDATE SET name = EXCLUDED.name, color = EXCLUDED.color, type = EXCLUDED.type
     RETURNING id`,
    [userId, tag.id, tag.name, tag.color, tag.type, MAX_TAGS],
  );
  return rows.length > 0;
}

export async function deleteTag(db: Db, userId: string, id: string): Promise<void> {
  await db.query('DELETE FROM tags WHERE user_id = $1 AND id = $2', [userId, id]);
}
