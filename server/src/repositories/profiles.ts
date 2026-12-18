import type { Db } from '../db.js';

export interface ProfileRow {
  id: string;
  nome: string | null;
  email: string | null;
  foto_url: string | null;
  role: string;
  active: boolean;
  criado_em: Date;
  atualizado_em: Date;
}

const COLUMNS = 'id, nome, email, foto_url, role, active, criado_em, atualizado_em';

export async function getProfile(db: Db, id: string): Promise<ProfileRow | null> {
  const { rows } = await db.query<ProfileRow>(`SELECT ${COLUMNS} FROM profiles WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

const SELF_WRITABLE = ['nome', 'email', 'foto_url'] as const;

/**
 * Cria ou atualiza o PRÓPRIO perfil. Só nome, e-mail e foto: role e active não passam
 * por aqui, então ninguém se promove a administrador pela API de perfil.
 * Campo ausente = mantém o valor; null explícito (foto_url) = limpa.
 */
export async function upsertOwnProfile(db: Db, id: string, input: Partial<Record<(typeof SELF_WRITABLE)[number], string | null>>): Promise<ProfileRow> {
  const fields = SELF_WRITABLE.filter((k) => input[k] !== undefined);
  const cols = ['id', ...fields];
  const params: unknown[] = [id, ...fields.map((k) => input[k])];
  const updates = [...fields.map((k) => `${k} = EXCLUDED.${k}`), 'atualizado_em = now()'];
  const { rows } = await db.query<ProfileRow>(
    `INSERT INTO profiles (${cols.join(', ')}) VALUES (${params.map((_, i) => `$${i + 1}`).join(', ')})
     ON CONFLICT (id) DO UPDATE SET ${updates.join(', ')}
     RETURNING ${COLUMNS}`,
    params,
  );
  return rows[0]!;
}

export interface AdminListFilters {
  role?: 'ADM' | 'USER';
  active?: boolean;
  q?: string;
  limit: number;
  offset: number;
}

export async function listProfiles(db: Db, f: AdminListFilters): Promise<{ items: ProfileRow[]; total: number }> {
  const where: string[] = [];
  const params: unknown[] = [];
  if (f.role) {
    params.push(f.role);
    where.push(`role = $${params.length}`);
  }
  if (f.active !== undefined) {
    params.push(f.active);
    where.push(`active = $${params.length}`);
  }
  if (f.q) {
    // escapa os curingas do LIKE para o termo ser tratado como texto literal
    params.push(`%${f.q.replace(/[\\%_]/g, '\\$&')}%`);
    where.push(`(lower(nome) LIKE lower($${params.length}) OR lower(email) LIKE lower($${params.length}))`);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = Number((await db.query<{ n: string }>(`SELECT count(*) AS n FROM profiles ${clause}`, params)).rows[0]?.n ?? 0);
  const { rows } = await db.query<ProfileRow>(
    `SELECT ${COLUMNS} FROM profiles ${clause} ORDER BY criado_em DESC, id LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, f.limit, f.offset],
  );
  return { items: rows, total };
}

const ADMIN_WRITABLE = ['role', 'active', 'nome'] as const;

export async function adminUpdateProfile(
  db: Db,
  id: string,
  patch: Partial<{ role: 'ADM' | 'USER'; active: boolean; nome: string }>,
): Promise<ProfileRow | null> {
  const fields = ADMIN_WRITABLE.filter((k) => patch[k] !== undefined);
  const sets = [...fields.map((k, i) => `${k} = $${i + 2}`), 'atualizado_em = now()'];
  const { rows } = await db.query<ProfileRow>(`UPDATE profiles SET ${sets.join(', ')} WHERE id = $1 RETURNING ${COLUMNS}`, [id, ...fields.map((k) => patch[k])]);
  return rows[0] ?? null;
}
