import pg from 'pg';

/**
 * Interface mínima de banco. Produção usa `pg` (createPool); os testes usam o PGlite,
 * que é um Postgres de verdade compilado para WASM. Toda consulta usa parâmetros ($1, $2...).
 */
export interface Db {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<{ rows: T[]; rowCount: number }>;
  /** Executa SQL sem parâmetros, possivelmente com vários comandos (migrações). */
  exec(sql: string): Promise<void>;
  end(): Promise<void>;
}

export function createPool(connectionString: string, ssl: boolean): Db {
  const pool = new pg.Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    ssl: ssl ? { rejectUnauthorized: true } : undefined,
  });
  // Um erro em conexão ociosa não pode derrubar o processo.
  pool.on('error', (err) => console.error(JSON.stringify({ level: 'error', msg: 'pg pool error', err: err.message })));

  return {
    async query<T>(text: string, params?: unknown[]) {
      const res = await pool.query(text, params as unknown[] | undefined);
      return { rows: res.rows as T[], rowCount: res.rowCount ?? 0 };
    },
    async exec(sql: string) {
      await pool.query(sql);
    },
    async end() {
      await pool.end();
    },
  };
}
