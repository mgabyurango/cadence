import Link from "next/link";
import { connection } from "next/server";
import { BarrasApiladasSemana, LineaMeta } from "@/components/graficos";
import { FiltrosTablero } from "@/components/filtros-tablero";
import { BarraH, Cifra, Estado, Figura, fmt, Medidor, pct, Tabla } from "@/components/tablero-ui";
import { requerirUsuario } from "@/lib/auth";
import { rows } from "@/lib/db";
import { ROLES } from "@/lib/roles";
import {
  anios,
  asistenciaSemanal,
  certificadosAcumulados,
  diagnosticoEntidad,
  type EstadoMeta,
  type Filtros,
  indicadores,
  porCurso,
  porEntidad,
  resumen,
  sectores,
} from "@/lib/tablero";

// Página que lee la base en cada visita: se renderiza al pedirla.
export const instant = false;

const EMBUDO = ["#84b9f3", "#519ced", "#2370cd", "#1757ac", "#0e3d7e"]; // rampa ordinal validada
const MODALIDADES = [
  { clave: "presencial", nombre: "Presencial" },
  { clave: "virtual_sincronica", nombre: "Virtual en vivo (Teams)" },
  { clave: "virtual_asincronica", nombre: "Virtual a su ritmo (Moodle)" },
];

type Canal = { canal: string; respuestas: number; trato: string | null; pct_trato_bajo: string; pct_no_resuelto: string; pct_recomendaria: string };
type Peor = { entidad: string; canal: string; respuestas: number; trato_prom: string | null; pct_no_resuelto: string };

export default async function Secretaria({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await connection();
  await requerirUsuario(ROLES.secretaria);
  const sp = await searchParams;
  const listaAnios = await anios();
  const f: Filtros = {
    anio: Number(sp.anio) || listaAnios[0],
    sector: sp.sector || null,
    entidadId: null,
  };

  const [r, entidades, semanas, acumulado, cursos, ind, listaSectores, canales, peores] = await Promise.all([
    resumen(f),
    porEntidad(f),
    asistenciaSemanal(f),
    certificadosAcumulados(f),
    porCurso(f),
    indicadores(f),
    sectores(),
    rows<Canal>(`
      SELECT canal, count(*)::int AS respuestas, round(avg(trato),2) AS trato,
             round(100.0*avg((trato<=3)::int),1) AS pct_trato_bajo,
             round(100.0*avg((NOT resuelto)::int),1) AS pct_no_resuelto,
             round(100.0*avg(recomendaria::int),1) AS pct_recomendaria
      FROM staging.encuesta_canal_respuesta r
      LEFT JOIN core.entidad_alias a ON a.alias = r.entidad_nombre
      LEFT JOIN core.entidad e ON e.id = a.entidad_id
      WHERE $1::text IS NULL OR e.sector = $1
      GROUP BY canal ORDER BY respuestas DESC`, [f.sector]),
    rows<Peor>(`
      SELECT b.entidad, b.canal, b.respuestas::int, b.trato_prom, b.pct_no_resuelto
      FROM analytics.v_linea_base_entidad b LEFT JOIN core.entidad e ON e.id = b.entidad_id
      WHERE b.respuestas >= 30 AND ($1::text IS NULL OR e.sector = $1)
      ORDER BY b.pct_no_resuelto DESC NULLS LAST LIMIT 8`, [f.sector]),
  ]);

  const sim = r.simulado;
  const diag = entidades.map((e) => ({ ...e, ...diagnosticoEntidad(e) }));
  const conteo = (s: EstadoMeta) => diag.filter((d) => d.estado === s).length;
  const faltanTotal = Math.max(0, r.meta - r.cubiertos);
  const qs = (extra: Record<string, string>) =>
    new URLSearchParams({ anio: String(f.anio), ...(f.sector ? { sector: f.sector } : {}), ...extra }).toString();
  const maxPct = Math.max(20, ...entidades.map((e) => e.pct));
  const embudo = [
    { etapa: "Atienden a la ciudadanía", n: r.planta, nota: "nómina de atención de cada entidad" },
    { etapa: "Con al menos 1 sesión", n: r.entrenados, nota: "entrenados" },
    { etapa: "Con 2 o más sesiones", n: r.entrenados - r.una, nota: "" },
    { etapa: "Con 3 o más sesiones", n: r.certificables, nota: "cumplen el requisito" },
    { etapa: "Certificado emitido", n: r.certificados, nota: "" },
  ];
  const mejorCurso = cursos.find((c) => c.respuestas >= 20);
  const peorCurso = [...cursos].reverse().find((c) => c.respuestas >= 20);

  return (
    <main className="min-h-screen bg-[#f9f9f9] text-[#191919]">
      <div className="mx-auto max-w-7xl px-6 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Link href="/" className="text-sm text-[#666666] hover:text-[#191919]">← Inicio</Link>
            <h1 className="mt-2 text-2xl font-semibold">Cuidadores de la Confianza · tablero de control</h1>
            <p className="text-sm text-[#666666]">
              Entrenamiento en habilidades para el servicio, {f.anio}
              {f.sector ? ` · sector ${f.sector}` : " · todo el Distrito"} · actualizado al {new Date().toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" })}
            </p>
          </div>
          <nav className="flex gap-2 text-sm">
            <Link href={`/secretaria/personas?${qs({})}`} className="rounded-lg border border-[#e7e7e7] bg-white px-3 py-2 hover:border-[#257de0]">Seguimiento a personas</Link>
            <Link href="/secretaria/casos" className="rounded-lg border border-[#e7e7e7] bg-white px-3 py-2 hover:border-[#257de0]">Casos por revisar</Link>
          </nav>
        </div>

        <FiltrosTablero anios={listaAnios} sectores={listaSectores} anio={f.anio} sector={f.sector} />

        {/* ---------- 1. ¿Vamos a llegar? ---------- */}
        <section className="mt-6 grid gap-4 lg:grid-cols-[1.4fr_1fr_1fr]">
          <Cifra
            hero
            etiqueta={`Servidores certificados en ${f.anio}`}
            valor={fmt(r.certificados)}
            detalle={<>Cubren <b className="text-[#191919]">{fmt(r.cubiertos)} de {fmt(r.meta)}</b> cupos de la meta (10 % en cada entidad){faltanTotal ? <> · faltan {fmt(faltanTotal)}</> : null}</>}
          >
            <Medidor valor={r.cubiertos} meta={r.meta} etiqueta={`${fmt(pct(r.cubiertos, r.meta))} % de la meta cubierta · lo que una entidad certifica de más no cubre a otra`} />
            {sim && <p className="mt-3"><span className="text-[11px] text-[#666666]">⦿ datos simulados del piloto</span></p>}
          </Cifra>
          <Cifra
            etiqueta="A un paso de certificarse"
            valor={fmt(r.a_un_paso)}
            detalle="tienen 2 sesiones: una más y cuentan"
            href={`/secretaria/personas?${qs({ estado: "a_un_paso" })}`}
          >
            <p className="mt-3 text-sm font-medium text-[#1b64be]">Ver a quién invitar →</p>
          </Cifra>
          <Cifra
            etiqueta="Listos, sin certificado emitido"
            valor={fmt(r.listos_sin_emitir)}
            detalle="ya tienen 3 sesiones válidas"
            href={`/secretaria/personas?${qs({ estado: "listos" })}`}
          >
            <p className="mt-3 text-sm font-medium text-[#1b64be]">Ver y emitir →</p>
          </Cifra>
        </section>

        <section className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Cifra etiqueta="Servidores entrenados" valor={fmt(r.entrenados)} detalle={`${fmt(pct(r.entrenados, r.planta), 1)} % de ${fmt(r.planta)} que atienden`} />
          <Cifra etiqueta="Entidades que cumplen el 10 %" valor={`${r.entidades_cumplen} de ${r.entidades}`}>
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
              {(["cerca", "riesgo", "critico"] as const).map((e) => (
                <span key={e} className="inline-flex items-center gap-1"><Estado estado={e} /><span className="text-xs text-[#666666]">{conteo(e)}</span></span>
              ))}
            </div>
          </Cifra>
          <Cifra etiqueta="Cuidadores recurrentes" valor={`${fmt(pct(r.recurrentes, r.certificados), 1)} %`} detalle={`${fmt(r.recurrentes)} ya se habían certificado antes`} />
          <Cifra etiqueta="Una sola sesión" valor={fmt(r.una)} detalle="empezaron y no volvieron: recordarles su ruta" href={`/secretaria/personas?${qs({ estado: "una" })}`} />
        </section>

        {/* ---------- 2. Embudo y ritmo ---------- */}
        <section className="mt-6 grid gap-4 lg:grid-cols-[1fr_1.6fr]">
          <Figura
            titulo="¿Dónde se queda la gente?"
            lectura={<>De cada 100 entrenados, {Math.round(pct(r.certificables, r.entrenados))} llegan a 3 sesiones. El mayor salto está entre la primera y la segunda.</>}
            simulado={sim}
            tabla={<Tabla cabeza={["Etapa", "Personas", "% de la planta"]} numericas={[1, 2]} filas={embudo.map((e) => [e.etapa, fmt(e.n), `${fmt(pct(e.n, r.planta), 1)} %`])} />}
          >
            <ol className="space-y-3">
              {embudo.map((e, i) => (
                <li key={e.etapa}>
                  <div className="flex items-baseline justify-between text-sm">
                    <span>{e.etapa}</span>
                    <span className="font-semibold">{fmt(e.n)}</span>
                  </div>
                  <BarraH
                    valor={e.n}
                    max={r.planta}
                    color={EMBUDO[i]}
                    alto={16}
                    tooltip={<><b>{e.etapa}</b>: {fmt(e.n)} · {fmt(pct(e.n, r.planta), 1)} % de la planta{i > 0 ? ` · ${fmt(pct(e.n, embudo[i - 1].n), 0)} % de la etapa anterior` : ""}</>}
                  />
                </li>
              ))}
            </ol>
          </Figura>

          <Figura
            titulo="Certificados acumulados frente a la suma de metas"
            lectura={`El total ya llega a la suma de metas, pero ${r.entidades - r.entidades_cumplen} entidades siguen por debajo del 10 %: faltan ${fmt(faltanTotal)} certificados donde sí cuentan.`}
            simulado={sim}
            tabla={<Tabla cabeza={["Semana", "Certificados acumulados"]} numericas={[1]} filas={acumulado.map((a) => [a.semana, fmt(a.certificados)])} />}
          >
            <LineaMeta datos={acumulado} meta={r.meta} />
          </Figura>
        </section>

        <section className="mt-4">
          <Figura
            titulo="Asistencias válidas por semana"
            lectura="Las presenciales exigen 30 personas por sesión; las virtuales en vivo cuentan si la persona estuvo al menos 80 minutos conectada."
            simulado={sim}
            tabla={<Tabla cabeza={["Semana", ...MODALIDADES.map((m) => m.nombre)]} numericas={[1, 2, 3]} filas={semanas.map((s) => [s.semana, fmt(s.presencial), fmt(s.virtual_sincronica), fmt(s.virtual_asincronica)])} />}
          >
            <div className="mb-2 flex flex-wrap gap-4 text-xs text-[#191919]">
              {MODALIDADES.map((m, i) => (
                <span key={m.clave} className="inline-flex items-center gap-1.5">
                  <span className="inline-block size-2.5 rounded-sm" style={{ background: ["#257de0", "#f47230", "#00b894"][i] }} />
                  {m.nombre}
                </span>
              ))}
            </div>
            <BarrasApiladasSemana datos={semanas} series={MODALIDADES} />
          </Figura>
        </section>

        {/* ---------- 3. Control por entidad ---------- */}
        <section id="entidades" className="mt-6 scroll-mt-4">
          <Figura
            titulo="Avance de cada entidad hacia el 10 %"
            lectura={<>Ordenadas de menor a mayor avance. La línea punteada es la meta del 10 %. La acción sugerida usa primero a quienes ya están cerca.</>}
            simulado={sim}
          >
            <div className="max-h-[560px] overflow-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 z-20 bg-white text-left text-xs text-[#666666]">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Entidad</th>
                    <th className="w-[22%] py-2 pr-3 font-medium">% certificado</th>
                    <th className="py-2 pr-3 text-right font-medium">Certificados / meta</th>
                    <th className="py-2 pr-3 text-right font-medium">A un paso</th>
                    <th className="py-2 pr-3 font-medium">Estado</th>
                    <th className="py-2 font-medium">Acción sugerida</th>
                  </tr>
                </thead>
                <tbody>
                  {diag.map((e) => (
                    <tr key={e.entidad_id} className="border-t border-[#e7e7e7] align-middle hover:bg-[#f9f9f9]">
                      <td className="py-2 pr-3">
                        <Link href={`/entidad/${e.entidad_id}?anio=${f.anio}`} className="hover:text-[#1b64be] hover:underline">{e.entidad}</Link>
                        <p className="text-xs text-[#666666]">{e.sector} · {fmt(e.planta)} atienden</p>
                      </td>
                      <td className="py-2 pr-3">
                        <div className="flex items-center gap-2">
                          <div className="flex-1">
                            <BarraH
                              valor={e.pct}
                              max={maxPct}
                              color={e.estado === "cumple" ? "#257de0" : "#c2c2c2"}
                              referencia={10}
                              tooltip={<><b>{e.entidad}</b><br />{fmt(e.certificados)} certificados de {fmt(e.planta)} · {fmt(e.pct, 1)} %<br />{fmt(e.entrenados)} entrenados · {fmt(e.a_un_paso)} a un paso</>}
                            />
                          </div>
                          <span className="w-12 text-right tabular-nums">{fmt(e.pct, 1)} %</span>
                        </div>
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums">{fmt(e.certificados)} / {fmt(e.meta)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{fmt(e.a_un_paso)}</td>
                      <td className="py-2 pr-3"><Estado estado={e.estado} /></td>
                      <td className="py-2 text-xs text-[#191919]">{e.accion}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Figura>
        </section>

        {/* ---------- 4. Qué temáticas funcionan ---------- */}
        <section className="mt-6">
          <Figura
            titulo="¿Qué temáticas funcionan?"
            lectura={mejorCurso && peorCurso ? <>Mejor calificada: <b>{mejorCurso.curso}</b> ({fmt(mejorCurso.satisfaccion, 2)}/5). Para revisar: <b>{peorCurso.curso}</b> ({fmt(peorCurso.satisfaccion, 2)}/5).</> : undefined}
            simulado={sim}
          >
            <Tabla
              cabeza={["Temática", "Ciclo", "Sesiones", "Asistencias", "Satisfacción (1–5)", "", "Recuerda a 3 meses"]}
              numericas={[1, 2, 3, 5, 6]}
              filas={cursos.map((c) => [
                c.curso,
                c.ciclo ?? "—",
                fmt(c.sesiones),
                fmt(c.asistentes),
                <div key="b" className="min-w-32">
                  <BarraH valor={(c.satisfaccion ?? 1) - 1} max={4} color={c === mejorCurso ? "#257de0" : "#c2c2c2"} tooltip={<>{c.curso}: {fmt(c.satisfaccion, 2)}/5 · utilidad {fmt(c.utilidad, 2)} · {fmt(c.respuestas)} respuestas</>} />
                </div>,
                fmt(c.satisfaccion, 2),
                c.recuerda === null ? "—" : `${fmt(c.recuerda, 0)} %`,
              ])}
            />
          </Figura>
        </section>

        {/* ---------- 5. Los 4 indicadores del reto ---------- */}
        <section className="mt-6">
          <h2 className="text-lg font-semibold">Los 4 indicadores del reto</h2>
          <p className="text-sm text-[#666666]">Uso activo y calificación por servidor solo existen donde ya está Confía (5 entidades piloto, desde el 1 de octubre).</p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Cifra etiqueta={`Uso activo mensual (${ind.uso_activo_mes ?? "—"})`} valor={`${fmt(ind.uso_activo_pct, 1)} %`} detalle={`de ${fmt(ind.con_acceso)} con acceso · meta ≥ 45 %`}>
              <Medidor valor={ind.uso_activo_pct ?? 0} meta={45} />
            </Cifra>
            <Cifra etiqueta="Recuerdan lo aprendido a 3 meses" valor={`${fmt(ind.recordacion_pct, 1)} %`} detalle={`${fmt(ind.recordacion_n)} respuestas · meta ≥ 70 %`}>
              <Medidor valor={ind.recordacion_pct ?? 0} meta={70} />
            </Cifra>
            <Cifra etiqueta="Cuidadores recurrentes" valor={`${fmt(pct(r.recurrentes, r.certificados), 1)} %`} detalle="certificados del año con certificación anterior" />
            <Cifra
              etiqueta="Calificaciones 1–3 (QR ciudadano)"
              valor={`${fmt(ind.qr_bajo_cert, 1)} %`}
              detalle={<>con certificado vs. <b className="text-[#191919]">{fmt(ind.qr_bajo_sin, 1)} %</b> sin certificado · {fmt(ind.qr_n)} calificaciones</>}
            />
          </div>
          <p className="mt-2 text-xs text-[#666666]">
            Satisfacción de los servidores con el entrenamiento: {fmt(ind.fb_antes, 2)}/5 antes del piloto → {fmt(ind.fb_despues, 2)}/5 desde octubre.
            No resuelto (QR): {fmt(ind.qr_nores_cert, 1)} % con certificado vs. {fmt(ind.qr_nores_sin, 1)} % sin certificado. Ojo: quien se certifica puede ser más comprometido de entrada; la comparación fuerte es la misma persona antes y después (METRICAS.md §3.2).
            {sim && " Todas estas cifras son simuladas."}
          </p>
        </section>

        {/* ---------- 6. Línea base real ---------- */}
        <section className="mt-8 grid gap-4 lg:grid-cols-[1fr_1.4fr]">
          <Figura
            titulo="Línea base ciudadana por canal"
            lectura="Encuestas de satisfacción actuales, 1 sep – 11 dic 2026, antes de Confía. El trato presencial casi no tiene margen; el cambio se ve en lo no resuelto y en las colas."
            real
            tabla={<Tabla cabeza={["Canal", "Respuestas", "Trato", "% trato 1–3", "% no resuelto", "% recomendaría"]} numericas={[1, 2, 3, 4, 5]} filas={canales.map((c) => [c.canal, fmt(c.respuestas), c.trato ?? "—", `${c.pct_trato_bajo} %`, `${c.pct_no_resuelto} %`, `${c.pct_recomendaria} %`])} />}
          >
            {canales.length === 0 ? (
              <p className="text-sm text-[#666666]">Sin datos. Corre <code>scripts/descargar_insumos.sh</code> y <code>etl/cargar_encuestas.py</code>.</p>
            ) : (
              <ul className="space-y-3">
                {canales.map((c) => (
                  <li key={c.canal}>
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="capitalize">{c.canal} <span className="text-xs text-[#666666]">· {fmt(c.respuestas)} respuestas{c.trato ? ` · trato ${c.trato}/5` : ""}</span></span>
                      <span className="font-semibold">{c.pct_no_resuelto} % no resuelto</span>
                    </div>
                    <BarraH valor={Number(c.pct_no_resuelto)} max={40} tooltip={<>{c.canal}: {c.pct_no_resuelto} % no resuelto · {c.pct_trato_bajo} % trato 1–3 · {c.pct_recomendaria} % recomendaría</>} />
                  </li>
                ))}
              </ul>
            )}
          </Figura>
          <Figura
            titulo="Dónde más se queda sin resolver"
            lectura="Entidades y canales con al menos 30 respuestas: candidatas para la próxima oleada del piloto."
            real
            tabla={<Tabla cabeza={["Entidad", "Canal", "Respuestas", "Trato", "% no resuelto"]} numericas={[2, 3, 4]} filas={peores.map((p) => [p.entidad, p.canal, fmt(p.respuestas), p.trato_prom ?? "—", `${p.pct_no_resuelto} %`])} />}
          >
            <ul className="space-y-2">
              {peores.map((p, i) => (
                <li key={p.entidad + p.canal} className="grid grid-cols-[1fr_auto] items-center gap-x-3 text-sm">
                  <span className="truncate">{p.entidad} <span className="text-xs capitalize text-[#666666]">· {p.canal}</span></span>
                  <span className="font-semibold tabular-nums">{p.pct_no_resuelto} %</span>
                  <div className="col-span-2">
                    <BarraH valor={Number(p.pct_no_resuelto)} max={Math.max(...peores.map((x) => Number(x.pct_no_resuelto)))} color={i === 0 ? "#257de0" : "#c2c2c2"} alto={8}
                      tooltip={<>{p.entidad} · {p.canal}: {p.pct_no_resuelto} % no resuelto de {fmt(p.respuestas)} respuestas · trato {p.trato_prom}</>} />
                  </div>
                </li>
              ))}
            </ul>
          </Figura>
        </section>
      </div>
    </main>
  );
}
