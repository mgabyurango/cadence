import pg from "pg";

/** true si hay una base de Confía con datos a la que conectarse (si no, los tests de integración se saltan). */
export async function hayBase(): Promise<boolean> {
  const c = new pg.Client({ connectionString: process.env.DATABASE_URL ?? "postgresql://confia:confia@localhost:5432/confia", connectionTimeoutMillis: 1500 });
  try {
    await c.connect();
    const r = await c.query("SELECT count(*)::int AS n FROM core.vinculacion");
    return r.rows[0].n > 0;
  } catch {
    return false;
  } finally {
    await c.end().catch(() => {});
  }
}
