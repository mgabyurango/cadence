import { AvisoInstalacion } from "@/components/academico/aviso-instalacion";
import { academicoInstalado } from "@/lib/academico/instalado";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { RutaPanel } from "@/components/academico/ruta-panel";
import { Lucero } from "@/components/lucero";
import { BarrasPastillas, LineaTiempo, Luz, TituloSeccion } from "@/components/marca/piezas";
import { FAMILIAS } from "@/lib/academico/datos";
import { constelaciones } from "@/lib/academico/motor";
import { cursos, diplomasDe, progresoRuta, resultadosDe } from "@/lib/academico/servidor";
import { requerirUsuario } from "@/lib/auth";
import { rows } from "@/lib/db";
import { ROLES } from "@/lib/roles";

export const instant = false;

const NIVEL: Record<string, string> = { alta: "Prioridad alta", media: "Prioridad media", baja: "Prioridad baja", mantenimiento: "Mantener", sin_evidencia: "Sin evidencia" };

export default async function Page() {
  await connection();
  const u = await requerirUsuario(ROLES.funcionario);
  if (!(await academicoInstalado())) return <AvisoInstalacion />;
  const p = await progresoRuta(u.id);
  if (!p) redirect("/servidor/diagnostico");

  const [{ intento_id }] = await rows<{ intento_id: string }>(`SELECT intento_id::text FROM academico.ruta WHERE id = $1`, [p.ruta.id]);
  const [resultados, catalogo, aprobadas, diplomas] = await Promise.all([
    resultadosDe(intento_id),
    cursos(),
    rows<{ curso_id: string; familia_id: string | null; programa: string }>(
      `SELECT a.curso_id, c.familia_id, c.programa FROM academico.actividad_aprobada a JOIN academico.curso c ON c.id = a.curso_id WHERE a.persona_id = $1`,
      [u.id],
    ),
    diplomasDe(u.id),
  ]);
  const porId = new Map(catalogo.map((c) => [c.id, c]));
  const nombreFam = new Map(FAMILIAS.map((f) => [f.id, f.nombre]));
  const s = p.ruta.snapshot;
  const constel = constelaciones(aprobadas.filter((a) => a.programa === "cultivando").map((a) => ({ id: a.curso_id, familia: a.familia_id })));

  const conPuntaje = resultados.filter((r) => r.s !== null);
  const notas = resultados.filter((r) => r.incierta || r.discrepancia || r.s === null);

  return (
    <main className="mx-auto max-w-4xl space-y-12 px-5 py-8 sm:px-8">
      <Link href="/servidor/diagnostico" className="text-sm font-bold text-ladrillo hover:underline">← Diagnóstico</Link>
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-xl space-y-3">
          <p className="text-xs font-bold tracking-wider text-tinta-suave uppercase">Tu formación</p>
          <h1 className="text-4xl leading-tight font-semibold sm:text-5xl">Mi ruta de aprendizaje</h1>
          <p className="text-[17px] leading-relaxed">
            Calculada con reglas fijas a partir de tus respuestas{s.ciudadanoUsado?.length ? " y de las calificaciones ciudadanas" : ""}. Nadie más ve tus resultados individuales.
          </p>
        </div>
        <Lucero expresion={p.ruta.estado === "certificada" ? "logro" : "motivada"} tamano={120} prioridad />
      </header>

      <RutaPanel
        d={{
          estado: p.ruta.estado,
          estadoOferta: s.estado,
          meta: s.meta,
          objetivos: s.objetivos.map((o) => ({
            familia: o.familia,
            nombreFamilia: nombreFam.get(o.familia) ?? o.familia,
            tipo: o.tipo,
            sugerida: o.sugerida,
            alternativas: o.alternativas.map((a) => ({ id: a.id, ua: a.ua, nombre: porId.get(a.id)?.nombre ?? a.id, formato: porId.get(a.id)?.formato ?? "", sintetico: !!porId.get(a.id)?.sintetico })),
          })),
          experiencias: s.experiencias.map((x) => ({ ...x, nombre: porId.get(x.id)?.nombre ?? x.id })),
          eleccion: p.ruta.eleccion,
          aprobadas: aprobadas.map((a) => a.curso_id),
          progreso: {
            ua: p.ua,
            certificable: p.certificable,
            faltan: p.faltan.map((f) =>
              f.replace(/(TEC|SOC|EST)-\d\d/, (id) => nombreFam.get(id) ?? id).replace("voz_experta", "Voz Experta").replace("(historia)", "(Historia que Inspira)"),
            ),
          },
          alertas: s.alertas,
        }}
      />

      <section className="space-y-5">
        <TituloSeccion titulo="Tus resultados por habilidad" detalle="Evidencia preliminar: una situación por habilidad no demuestra dominio. Arriba, lo que más te conviene trabajar primero." />
        {conPuntaje.length > 0 && (
          <BarrasPastillas
            max={100}
            fondo="bg-white"
            filas={conPuntaje.map((r) => ({ etiqueta: r.nombre, valor: r.s ?? 0, texto: String(Math.round(r.s ?? 0)), cumple: !(r.nivel === "alta" || r.nivel === "media") }))}
          />
        )}
        <p className="flex flex-wrap gap-4 text-sm">
          <span className="flex items-center gap-1.5"><span className="size-3.5 rounded bg-ladrillo" />Prioridad alta o media</span>
          <span className="flex items-center gap-1.5"><span className="size-3.5 rounded bg-aguacero-oscuro" />Mantener o prioridad baja</span>
        </p>
        {notas.length > 0 && (
          <ul className="space-y-1 text-sm text-tinta-suave">
            {notas.map((r) => (
              <li key={r.familia_id}>
                <b className="text-tinta">{r.nombre}:</b> {NIVEL[r.nivel]}
                {r.incierta && " · respondiste «No estoy seguro»"}
                {r.discrepancia && " · tu autoevaluación y la situación no coinciden"}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-5">
        <TituloSeccion titulo="Tus constelaciones" detalle="Una estrella por cada curso complementario que apruebas en cada temática (máximo 5)." />
        <div className="grid gap-y-6 [grid-template-columns:repeat(auto-fit,minmax(200px,1fr))]">
          {Object.values(constel).map((c) => (
            <div key={c.nombre} className="flex flex-col gap-2 border-l border-linea px-5">
              <div className="flex gap-1" role="img" aria-label={`${c.estrellas} de 5 estrellas`}>
                {Array.from({ length: 5 }, (_, i) => (
                  <span key={i} className={i < c.estrellas ? "" : "opacity-25 grayscale"}><Luz tamano={24} /></span>
                ))}
              </div>
              <p className="font-display text-xl font-semibold">Constelación {c.nombre}</p>
              <p className="text-sm text-tinta-suave">{c.cursos} cursos complementarios</p>
            </div>
          ))}
        </div>
      </section>

      {diplomas.length > 0 && (
        <section className="space-y-5">
          <TituloSeccion titulo="Mis diplomas" />
          <LineaTiempo
            hitos={diplomas.map((d) => ({
              cuando: d.emitido_en.slice(0, 4),
              titulo: d.programa === "fundamentos" ? "Fundamentos de la Confianza" : `Cultivando Confianza n.º ${d.numero}`,
              detalle: `Código ${d.codigo} · ${d.emitido_en.slice(0, 10)}`,
              estado: "hecho" as const,
              programa: d.programa === "fundamentos" ? ("fundamentos" as const) : ("cultivando" as const),
            }))}
          />
        </section>
      )}
    </main>
  );
}
