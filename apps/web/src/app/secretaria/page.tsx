import Link from "next/link";
import { connection } from "next/server";
import { requerirUsuario } from "@/lib/auth";
import { rows } from "@/lib/db";
import { ROLES } from "@/lib/roles";

// Página que lee la base en cada visita: se renderiza al pedirla.
export const instant = false;

type Canal = { canal: string; respuestas: number; trato: string | null; pct_trato_bajo: string | null; pct_no_resuelto: string; pct_recomendaria: string };
type Entidad = { entidad: string; canal: string; respuestas: number; trato_prom: string | null; pct_no_resuelto: string };

export default async function Secretaria() {
  await connection();
  await requerirUsuario(ROLES.secretaria);
  const [canales, peores] = await Promise.all([
    rows<Canal>(`
      SELECT canal, count(*)::int AS respuestas,
             round(avg(trato),2) AS trato,
             round(100.0*avg((trato<=3)::int),1) AS pct_trato_bajo,
             round(100.0*avg((NOT resuelto)::int),1) AS pct_no_resuelto,
             round(100.0*avg(recomendaria::int),1) AS pct_recomendaria
      FROM staging.encuesta_canal_respuesta GROUP BY canal ORDER BY respuestas DESC`),
    rows<Entidad>(`
      SELECT entidad, canal, respuestas::int, trato_prom, pct_no_resuelto
      FROM analytics.v_linea_base_entidad
      WHERE respuestas >= 30
      ORDER BY pct_no_resuelto DESC NULLS LAST LIMIT 10`),
  ]);

  return (
    <main className="mx-auto max-w-5xl p-8">
      <Link href="/" className="text-sm text-amber-700">← Inicio</Link>
      <h1 className="mt-4 text-2xl font-semibold">Secretaría General · línea base</h1>
      <p className="text-sm text-zinc-500">Encuestas de satisfacción ciudadana reales, sep–dic 2026 (antes de Confía).</p>

      {canales.length === 0 ? (
        <p className="mt-8 rounded-lg bg-white p-4">Sin datos. Corre <code>scripts/descargar_insumos.sh</code> y <code>etl/cargar_encuestas.py</code>.</p>
      ) : (
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {canales.map((c) => (
            <div key={c.canal} className="rounded-xl border bg-white p-4">
              <p className="text-sm capitalize text-zinc-500">{c.canal}</p>
              <p className="text-3xl font-semibold">{c.pct_no_resuelto}%</p>
              <p className="text-sm text-zinc-500">no resuelto</p>
              <p className="mt-2 text-xs text-zinc-500">
                {c.respuestas.toLocaleString("es-CO")} respuestas · trato {c.trato ?? "—"} / 5 · {c.pct_recomendaria}% recomendaría
              </p>
            </div>
          ))}
        </div>
      )}

      <h2 className="mt-10 text-lg font-semibold">Dónde más se queda sin resolver (≥ 30 respuestas)</h2>
      <table className="mt-3 w-full text-sm">
        <thead className="text-left text-zinc-500">
          <tr><th className="py-1">Entidad</th><th>Canal</th><th className="text-right">Respuestas</th><th className="text-right">Trato</th><th className="text-right">% no resuelto</th></tr>
        </thead>
        <tbody>
          {peores.map((e) => (
            <tr key={e.entidad + e.canal} className="border-t">
              <td className="py-1">{e.entidad}</td><td className="capitalize">{e.canal}</td>
              <td className="text-right">{e.respuestas}</td><td className="text-right">{e.trato_prom ?? "—"}</td>
              <td className="text-right font-medium">{e.pct_no_resuelto}%</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-8 text-sm text-zinc-500">Por construir (Persona 1): los 4 indicadores del reto, ranking de entidades, efecto del piloto. Ver TAREAS.md.</p>
    </main>
  );
}
