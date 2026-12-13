import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { FiltrosTablero } from "@/components/filtros-tablero";
import { BarrasApiladasSemana } from "@/components/graficos";
import { BotonInforme } from "@/components/informe/boton";
import { ListaPersonas } from "@/components/lista-personas";
import { BarraH, Cifra, Estado, Figura, fmt, Medidor, pct, Tabla } from "@/components/tablero-ui";
import { requerirUsuario } from "@/lib/auth";
import { rows } from "@/lib/db";
import { destinatariosDe, ultimosInformes } from "@/lib/informes";
import { ROLES } from "@/lib/roles";
import { anios, asistenciaSemanal, ciudadaniaEntidad, diagnosticoEntidad, porEntidad, personas } from "@/lib/tablero";
import { fechaCorta } from "@/lib/formato";

// Página que lee la base en cada visita: se renderiza al pedirla.
export const instant = false;

const MODALIDADES = [
  { clave: "presencial", nombre: "Presencial" },
  { clave: "virtual_sincronica", nombre: "Virtual en vivo (Teams)" },
  { clave: "virtual_asincronica", nombre: "Virtual a su ritmo (Moodle)" },
];

type Calificacion = { mes: string; n: number; trato_prom: number; pct_trato_bajo: number; pct_no_resuelto: number };

export default async function Entidad({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await connection();
  const usuario = await requerirUsuario(ROLES.entidad);
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  // El enlace solo ve su entidad.
  if (usuario.rol === "enlace_entidad" && usuario.entidadId !== id) redirect(`/entidad/${usuario.entidadId}`);

  const sp = await searchParams;
  const listaAnios = await anios();
  const anio = Number(sp.anio) || listaAnios[0];

  // El ranking se calcula sobre todas las entidades; luego tomamos esta.
  const todas = await porEntidad({ anio, sector: null, entidadId: null });
  const e = todas.find((x) => x.entidad_id === id);
  if (!e) {
    const [existe] = await rows<{ nombre: string }>(`SELECT nombre FROM core.entidad WHERE id = $1`, [id]);
    if (!existe) notFound();
    return (
      <main className="mx-auto max-w-3xl p-8">
        <h1 className="text-2xl font-semibold">{existe.nombre}</h1>
        <p className="mt-2 text-[#55586B]">Esta entidad aún no ha cargado su nómina de atención a la ciudadanía.</p>
      </main>
    );
  }
  const d = diagnosticoEntidad(e);
  const puesto = [...todas].sort((a, b) => b.pct - a.pct).findIndex((x) => x.entidad_id === id) + 1;
  const f = { anio, sector: null, entidadId: id };
  const esSecretaria = ROLES.secretaria.includes(usuario.rol);
  const [semanas, aUnPaso, listos, calif, simulado, [informe], destinatarios, ciud] = await Promise.all([
    asistenciaSemanal(f),
    personas(f, "a_un_paso", null),
    personas(f, "listos", null),
    rows<Calificacion>(
      `SELECT to_char(mes, 'YYYY-MM') AS mes, sum(n)::int AS n,
              round(sum(trato_prom * n) / sum(n), 2)::float AS trato_prom,
              round(sum(pct_trato_bajo * n) / sum(n), 1)::float AS pct_trato_bajo,
              round(sum(pct_no_resuelto * n) / sum(n), 1)::float AS pct_no_resuelto
       FROM analytics.mv_entidad_calificacion_mes WHERE entidad_id = $1 GROUP BY mes ORDER BY mes`,
      [id],
    ),
    rows<{ s: boolean }>(`SELECT EXISTS (SELECT 1 FROM core.vinculacion WHERE entidad_id = $1 AND fuente = 'simulado') AS s`, [id]).then((r) => r[0].s),
    // El enlace solo ve informes ya enviados; la Secretaría ve también los borradores.
    ultimosInformes([id]).then((xs) => xs.filter((x) => esSecretaria || x.enviado_en)),
    destinatariosDe(id),
    ciudadaniaEntidad(id),
  ]);
  const totalRazones = ciud.razones.reduce((a, r) => a + r.n, 0);
  const respuestas = ciud.canales.reduce((a, c) => a + c.n, 0);

  return (
    <main className="min-h-screen bg-[#FAF6EE] text-[#1E2235]">
      <header className="border-b-[6px] border-[#C4472D] bg-[#FFC233]">
        <div className="mx-auto max-w-6xl px-6 pb-7 pt-5">
          <Link href={usuario.rol === "enlace_entidad" ? "/" : `/secretaria?anio=${anio}&vista=entidades`} className="text-sm font-medium text-[#1E2235]/70 hover:text-[#1E2235]">← Volver</Link>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#1E2235]/70">Vista de entidad · {e.sector}</p>
              <h1 className="mt-1 text-3xl font-black tracking-tight">{e.entidad}</h1>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-[#1E2235]/80">
                {fmt(e.planta)} personas atienden a la ciudadanía · puesto {puesto} de {todas.length} en avance
                <span className="rounded-full bg-white px-2.5 py-0.5"><Estado estado={d.estado} /></span>
              </p>
            </div>
            <BotonInforme entidadId={id} anio={anio} inicial={informe ?? null} destinatarios={destinatarios} puedeEnviar={esSecretaria} />
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-6 pb-10">
        <FiltrosTablero anios={listaAnios} anio={anio} />

        <section className="mt-6 grid gap-4 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <Cifra hero etiqueta={`Certificados en ${anio}`} valor={fmt(e.certificados)} detalle={<>meta del 10 %: <b className="text-[#1E2235]">{fmt(e.meta)}</b>{d.faltan ? ` · faltan ${fmt(d.faltan)}` : " · cumplida"}</>}>
            <Medidor valor={e.certificados} meta={e.meta} etiqueta={`${fmt(e.pct, 1)} % de quienes atienden (meta 10 %)`} />
          </Cifra>
          <Cifra etiqueta="Entrenados" valor={fmt(e.entrenados)} detalle={`${fmt(pct(e.entrenados, e.planta), 1)} % de la planta`} />
          <Cifra etiqueta="A un paso" valor={fmt(e.a_un_paso)} detalle="les falta 1 paso para su diploma" />
          <Cifra etiqueta="Listos sin diploma" valor={fmt(e.listos_sin_emitir)} detalle="cumplen los requisitos" />
        </section>

        <p className="mt-4 rounded-3xl border border-[#E6E6E6] bg-white px-5 py-4 text-sm">
          <b>Qué hacer esta semana:</b> {d.accion}.
        </p>

        <section className="mt-4 grid gap-4 lg:grid-cols-2">
          <Figura titulo="Personas a un paso de certificarse" lectura="Acompáñalas: con un curso, la evaluación integradora o 2 UA más reciben su diploma y cuentan para la meta." simulado={simulado}>
            <ListaPersonas personas={aUnPaso} anio={anio} verEntidad={false} />
          </Figura>
          <Figura titulo="Cumplen los requisitos" lectura="El diploma se emite solo al completar; si aparece alguien aquí, revisa su registro." simulado={simulado}>
            <ListaPersonas personas={listos} anio={anio} verEntidad={false} />
          </Figura>
        </section>

        <section className="mt-4">
          <Figura
            titulo="Asistencias válidas por semana"
            simulado={simulado}
            tabla={<Tabla cabeza={["Semana", ...MODALIDADES.map((m) => m.nombre)]} numericas={[1, 2, 3]} filas={semanas.map((s) => [s.semana, fmt(s.presencial), fmt(s.virtual_sincronica), fmt(s.virtual_asincronica)])} />}
          >
            <div className="mb-2 flex flex-wrap gap-4 text-xs">
              {MODALIDADES.map((m, i) => (
                <span key={m.clave} className="inline-flex items-center gap-1.5">
                  <span className="inline-block size-2.5 rounded-sm" style={{ background: ["#C4472D", "#E8A300", "#2E6DA4"][i] }} />
                  {m.nombre}
                </span>
              ))}
            </div>
            <BarrasApiladasSemana datos={semanas} series={MODALIDADES} />
          </Figura>
        </section>

        {respuestas > 0 && (
          <section className="mt-4 grid gap-4 lg:grid-cols-2">
            <Figura
              titulo="Lo que dice la ciudadanía hoy"
              real
              lectura={<>Encuestas de satisfacción actuales{ciud.desde && ciud.hasta ? <> ({fechaCorta(ciud.desde)} – {fechaCorta(ciud.hasta)})</> : null}: {fmt(respuestas)} respuestas, comparadas con el promedio del Distrito en el mismo canal. Es la línea base antes de Confía.</>}
              tabla={<Tabla cabeza={["Canal", "Respuestas", "Trato", "Trato Distrito", "% trato 1–3", "% trato 1–3 Distrito", "% no resuelto", "% no resuelto Distrito"]} numericas={[1, 2, 3, 4, 5, 6, 7]}
                filas={ciud.canales.map((c) => [NOMBRE_CANAL[c.canal] ?? c.canal, fmt(c.n), fmt(c.trato, 2), fmt(c.d_trato, 2), `${fmt(c.bajo, 1)} %`, `${fmt(c.d_bajo, 1)} %`, `${fmt(c.nores, 1)} %`, `${fmt(c.d_nores, 1)} %`])} />}
            >
              <ul className="divide-y divide-[#E6E6E6]">
                {ciud.canales.map((c) => (
                  <li key={c.canal} className="py-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="font-semibold">{NOMBRE_CANAL[c.canal] ?? c.canal}</p>
                      <p className="text-xs text-[#55586B]">{fmt(c.n)} respuestas{c.n < 30 ? " · pocas para concluir" : ""}</p>
                    </div>
                    <div className="mt-1 grid grid-cols-3 gap-3 text-sm">
                      <Comparado pocas={c.n < 30} etiqueta="Trato (1–5)" valor={c.trato} distrito={c.d_trato} decimales={2} mejorSiSube />
                      <Comparado pocas={c.n < 30} etiqueta="Trato 1–3" valor={c.bajo} distrito={c.d_bajo} sufijo=" %" />
                      <Comparado pocas={c.n < 30} etiqueta="No resuelto" valor={c.nores} distrito={c.d_nores} sufijo=" %" />
                    </div>
                  </li>
                ))}
              </ul>
            </Figura>
            <Figura
              titulo="Por qué no se resolvió"
              real
              lectura={totalRazones ? <>{fmt(totalRazones)} personas dijeron por qué su trámite no se resolvió. Son situaciones para practicar con Lucero.</> : "Nadie ha reportado un trámite sin resolver en las encuestas."}
              tabla={totalRazones ? <Tabla cabeza={["Razón", "Respuestas", "%"]} numericas={[1, 2]} filas={ciud.razones.map((r) => [r.razon, fmt(r.n), `${fmt(pct(r.n, totalRazones), 0)} %`])} /> : undefined}
            >
              {totalRazones > 0 && (
                <ul className="space-y-2.5">
                  {ciud.razones.map((r, i) => (
                    <li key={r.razon} className="text-sm">
                      <div className="mb-1 flex justify-between gap-3"><span>{r.razon}</span><span className="tabular-nums text-[#55586B]">{fmt(pct(r.n, totalRazones), 0)} %</span></div>
                      <BarraH valor={pct(r.n, totalRazones)} max={100} color={i === 0 ? "#C4472D" : "#4A4A4A"}
                        tooltip={<>{r.razon}: {fmt(r.n)} de {fmt(totalRazones)}</>} />
                    </li>
                  ))}
                </ul>
              )}
            </Figura>
          </section>
        )}

        {calif.length > 0 && (
          <section className="mt-4">
            <Figura
              titulo="Calificación ciudadana (QR por servidor)"
              lectura="Agregada por mes; solo se muestran meses con 5 o más calificaciones. Las calificaciones individuales son privadas de cada servidor."
              simulado={simulado}
              tabla={<Tabla cabeza={["Mes", "Calificaciones", "Trato", "% trato 1–3", "% no resuelto"]} numericas={[1, 2, 3, 4]} filas={calif.map((c) => [c.mes, fmt(c.n), fmt(c.trato_prom, 2), `${fmt(c.pct_trato_bajo, 1)} %`, `${fmt(c.pct_no_resuelto, 1)} %`])} />}
            >
              <ul className="space-y-2">
                {calif.map((c) => (
                  <li key={c.mes} className="grid grid-cols-[5rem_1fr_auto] items-center gap-3 text-sm">
                    <span className="text-[#55586B]">{c.mes}</span>
                    <BarraH valor={c.pct_trato_bajo} max={Math.max(10, ...calif.map((x) => x.pct_trato_bajo))}
                      tooltip={<>{c.mes}: {fmt(c.pct_trato_bajo, 1)} % con trato 1–3 · {fmt(c.pct_no_resuelto, 1)} % no resuelto · {fmt(c.n)} calificaciones</>} />
                    <span className="w-28 text-right tabular-nums">{fmt(c.pct_trato_bajo, 1)} % trato 1–3</span>
                  </li>
                ))}
              </ul>
            </Figura>
          </section>
        )}
      </div>
    </main>
  );
}

const NOMBRE_CANAL: Record<string, string> = { presencial: "Presencial", telefonico: "Telefónico", virtual: "Virtual", territorial: "Territorial" };

/** Valor de la entidad frente al Distrito, con flecha y color según si está mejor o peor. */
function Comparado({ etiqueta, valor, distrito, sufijo = "", decimales = 1, mejorSiSube = false, pocas = false }: {
  etiqueta: string; valor: number | null; distrito: number | null; sufijo?: string; decimales?: number; mejorSiSube?: boolean; pocas?: boolean;
}) {
  if (valor === null) {
    return (
      <div>
        <p className="text-xs text-[#55586B]">{etiqueta}</p>
        <p className="text-xs text-[#55586B]">No se pregunta en este canal</p>
      </div>
    );
  }
  if (pocas) {
    return (
      <div>
        <p className="text-xs text-[#55586B]">{etiqueta}</p>
        <p className="font-bold tabular-nums">{fmt(valor, decimales)}{sufijo}</p>
        <p className="text-xs text-[#55586B]">Distrito {fmt(distrito, decimales)}{sufijo}</p>
      </div>
    );
  }
  const dif = distrito !== null ? valor - distrito : null;
  const umbral = decimales === 2 ? 0.05 : 0.5;
  const estado = dif === null || Math.abs(dif) < umbral ? "igual" : (dif > 0) === mejorSiSube ? "mejor" : "peor";
  return (
    <div>
      <p className="text-xs text-[#55586B]">{etiqueta}</p>
      <p className="font-bold tabular-nums">{fmt(valor, decimales)}{sufijo}</p>
      <p className={`text-xs ${estado === "mejor" ? "text-[#006C10]" : estado === "peor" ? "text-[#C4472D]" : "text-[#55586B]"}`}>
        {estado === "igual" ? "igual que el " : estado === "mejor" ? "mejor que el " : "peor que el "}Distrito {fmt(distrito, decimales)}{sufijo}
      </p>
    </div>
  );
}
