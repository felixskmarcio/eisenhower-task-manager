import type { Request } from 'express';
import type { Db } from '../db.js';

export type AuditAction = 'CREATE' | 'UPDATE' | 'DELETE' | 'ACCESS_DENIED';

/**
 * Registra uma ação na trilha de auditoria. Nunca derruba a requisição: se o log
 * falhar, o erro vai para o log do servidor e a operação principal segue.
 */
export async function audit(
  db: Db,
  req: Request,
  entry: { userId: string; action: AuditAction; table: string; recordId?: string; oldData?: unknown; newData?: unknown },
): Promise<void> {
  try {
    await db.query(
      `INSERT INTO audit_logs (user_id, action, table_name, record_id, old_data, new_data, ip_address, user_agent)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7, $8)`,
      [
        entry.userId,
        entry.action,
        entry.table,
        entry.recordId ?? null,
        entry.oldData === undefined ? null : JSON.stringify(entry.oldData),
        entry.newData === undefined ? null : JSON.stringify(entry.newData),
        req.ip ?? null,
        (req.header('user-agent') ?? '').slice(0, 255) || null,
      ],
    );
  } catch (err) {
    console.error(JSON.stringify({ level: 'error', msg: 'audit failed', err: (err as Error).message }));
  }
}
