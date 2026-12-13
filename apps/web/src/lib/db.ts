import { Pool, type QueryResultRow } from "pg";

// Una sola conexión compartida en desarrollo (evita abrir un pool por cada recarga en caliente).
const globalForPg = globalThis as unknown as { pgPool?: Pool };

export const pool =
  globalForPg.pgPool ??
  new Pool({ connectionString: process.env.DATABASE_URL ?? "postgresql://confia:confia@localhost:5432/confia" });

if (process.env.NODE_ENV !== "production") globalForPg.pgPool = pool;

/** Consulta con parámetros ($1, $2…). Nunca pegues valores del usuario dentro del SQL. */
export async function rows<T extends QueryResultRow>(sql: string, params: unknown[] = []): Promise<T[]> {
  const res = await pool.query<T>(sql, params);
  return res.rows;
}
