import { AvisoInstalacion } from "@/components/academico/aviso-instalacion";
import { academicoInstalado } from "@/lib/academico/instalado";
import Link from "next/link";
import { connection } from "next/server";
import { Lucero } from "@/components/lucero";
import { FAMILIAS } from "@/lib/academico/datos";
import { categoriaDe } from "@/lib/academico/motor";
import { VERIFICACION, resumenVerificacion } from "@/lib/academico/trazabilidad";
import { requerirUsuario } from "@/lib/auth";
import { rows } from "@/lib/db";
import { ROLES } from "@/lib/roles";

export const instant = false;

const DIM: Record<string, string> = { tecnica: "Técnica", socioemocional: "Socioemocional", estrategica: "Estratégica" };
const REV: Record<string, string> = { coherente: "Coherente", parcial: "Parcial", no_coincide: "No coincide" };
const COLOR: Record<string, string> = { coherente: "", parcial: "text-tinta-suave", no_coincide: "font-bold text-ladrillo" };

type Fila = { fila: number; celdas: Record<string, string>; familias: { familia_id: string | null; etiqueta: string | null; revision: string }[] | null };

export default async function Page({ searchParams }: { searchParams: Promise<{ dim?: string }> }) {
  await connection();
  await requerirUsuario(ROLES.secretaria);
  if (!(await academicoInstalado())) return <AvisoInstalacion />;
  const { dim } = await searchParams;
  const [filas, cobertura] = await Promise.all([
    rows<Fila>(
      `SELECT i.fila, i.celdas,
              json_agg(json_build_object('familia_id', f.familia_id, 'etiqueta', f.etiqueta, 'revision', f.revision) ORDER BY f.familia_id)
                FILTER (WHERE f.hoja IS NOT NULL) AS familias
       FROM academico.insumo_ehs i
       LEFT JOIN academico.insumo_familia f ON f.hoja = i.hoja AND f.fila = i.fila
       WHERE i.hoja = 'CI' GROUP BY i.fila, i.celdas ORDER BY i.fila`,
    ),
    rows<{ familia_id: string; n: number }>(
      `SELECT familia_id, count(*)::int AS n FROM academico.curso WHERE estado = 'publicado' AND programa = 'cultivando' AND NOT sintetico GROUP BY 1`,
    ),
  ]);
  const cursosReales = new Map(cobertura.map((c) => [c.familia_id, c.n]));
  const nombre = new Map(FAMILIAS.map((f) => [f.id, f.nombre]));
  const visibles = filas.filter((f) => !dim || (f.familias ?? []).some((x) => x.familia_id && categoriaDe(x.familia_id) === dim));
  const r = resumenVerificacion();
  const sinCorrespondencia = filas.filter((f) => !f.familias).length;

  return (
    <main className="mx-auto max-w-6xl space-y-12 px-5 py-8 sm:px-8">
      <Link href="/secretaria/catalogo" className="text-sm font-bold text-ladrillo hover:underline">← Catálogo</Link>
      <div className="-mt-8 flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-3xl space-y-3">
          <h1 className="text-4xl leading-tight font-semibold">Matriz de necesidades y trazabilidad</h1>
          <p className="text-[17px] leading-relaxed">
            Hoja «Consolidado de insumos» del Excel de Diagnóstico y cronograma 2026, con su texto original, la familia propuesta y si ya hay cursos reales que la cubran.
            Las correspondencias son una propuesta revisada por tema; falta la validación del equipo EHS.
          </p>
        </div>
        <Lucero expresion="estudiando" tamano={110} prioridad />
      </div>

      {filas.length === 0 ? (
        <div className="flex items-center gap-4 border-t-[3px] border-tinta pt-4">
          <Lucero expresion="pensativa" tamano={64} />
          <p className="text-sm">
            No hay insumos cargados. Corre <code>python etl/cargar_insumos_ehs.py</code> con el Excel en <code>data/raw/diagnostico_2026.xlsx</code>.
          </p>
        </div>
      ) : (
        <section className="border-t-[3px] border-tinta pt-3.5">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-tinta-suave">Dimensión:</span>
            {[["", "Todas"], ["tecnica", "Técnica"], ["socioemocional", "Socioemocional"], ["estrategica", "Estratégica"]].map(([v, t]) => (
              <Link key={v} href={v ? `?dim=${v}` : "?"} className={`rounded-full px-3.5 py-1 font-bold ${(dim ?? "") === v ? "bg-tinta text-white" : "bg-arena text-tinta hover:bg-linea"}`}>{t}</Link>
            ))}
            <span className="ml-auto text-xs text-tinta-suave">{filas.length} necesidades · {sinCorrespondencia} sin familia asignada</span>
          </div>
          <table className="mt-3 w-full text-sm">
            <thead className="text-left text-xs font-bold tracking-wider text-tinta-suave uppercase">
              <tr><th className="py-1 pr-2">Fila</th><th className="pr-2">Clasificación original</th><th className="pr-2">Temática propuesta</th><th className="pr-2">Familia propuesta</th><th>Cursos reales</th></tr>
            </thead>
            <tbody>
              {visibles.map((f) => (
                <tr key={f.fila} className="border-t border-linea align-top">
                  <td className="py-1.5 pr-2 tabular-nums">CI {f.fila}</td>
                  <td className="pr-2 text-xs">{f.celdas["Tipo de habilidad implicada"] ?? "—"}</td>
                  <td className="pr-2">{(f.celdas["Temática propuesta"] ?? f.celdas["Recomendación de acción 2026"] ?? "").slice(0, 140)}</td>
                  <td className="pr-2 text-xs">
                    {f.familias ? f.familias.map((x) => (
                      <p key={`${x.familia_id}${x.etiqueta}`} className={COLOR[x.revision]}>
                        {x.familia_id ? `${x.familia_id} · ${nombre.get(x.familia_id)}` : "Etiqueta: inspiración"}{x.revision !== "coherente" && ` (${REV[x.revision].toLowerCase()})`}
                      </p>
                    )) : <span className="font-bold text-ladrillo">Pendiente</span>}
                  </td>
                  <td className="text-xs">
                    {(f.familias ?? []).filter((x) => x.familia_id).map((x) => (
                      <p key={x.familia_id!} className="whitespace-nowrap">{x.familia_id}: {cursosReales.get(x.familia_id!) ?? 0}</p>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section className="border-t-[3px] border-tinta pt-3.5">
        <h2 className="text-2xl font-semibold">Verificación de las 19 situaciones del diagnóstico</h2>
        <p className="mt-1 text-sm text-tinta-suave">
          {r.coherente} referencias coherentes, {r.parcial} parciales y {r.no_coincide} que no coincide. {r.conManual} de 19 respuestas correctas tienen respaldo directo en el Manual v3 (cap. II o III).
        </p>
        <table className="mt-3 w-full text-sm">
          <thead className="text-left text-xs font-bold tracking-wider text-tinta-suave uppercase">
            <tr><th className="py-1 pr-2">Pregunta</th><th className="pr-2">Referencias del Excel</th><th>Respaldo en el Manual</th></tr>
          </thead>
          <tbody>
            {VERIFICACION.map((v) => (
              <tr key={v.pregunta} className="border-t border-linea align-top">
                <td className="py-1.5 pr-2">{v.pregunta} · {nombre.get(v.familia)}</td>
                <td className="pr-2 text-xs">
                  {v.referencias.map((x) => <p key={x.ref} className={COLOR[x.revision]}>{x.ref}: {x.nota}{x.revision !== "coherente" && ` (${REV[x.revision].toLowerCase()})`}</p>)}
                </td>
                <td className="text-xs">{v.manual ? `${v.manual.ref}: ${v.manual.nota}` : <span className="text-tinta-suave">Sin protocolo específico en cap. II–III</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-xs text-tinta-suave">
          Fuentes: Diagnóstico y cronograma de Entrenamiento 2026 (Excel EHS); Manual de Servicio a la Ciudadanía v3, cap. II y III (nov 2025); Informe de Necesidades de Cualificación 2025; Plan Anual 2026. Dimensión: {dim ? DIM[dim] : "todas"}.
        </p>
      </section>
    </main>
  );
}
