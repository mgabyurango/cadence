import { AvisoInstalacion } from "@/components/academico/aviso-instalacion";
import { academicoInstalado } from "@/lib/academico/instalado";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { RutaPanel } from "@/components/academico/ruta-panel";
import { Lucero } from "@/components/lucero";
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

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-6">
      <Link href="/servidor/diagnostico" className="text-sm text-[#C8102E]">← Diagnóstico</Link>
      <div className="flex items-center gap-4">
        <Lucero expresion={p.ruta.estado === "certificada" ? "logro" : "motivada"} tamano={80} prioridad />
        <div>
          <h1 className="text-2xl font-semibold">Mi ruta de aprendizaje</h1>
          <p className="text-sm text-[#5F5F5F]">Calculada con reglas fijas a partir de tus respuestas{s.ciudadanoUsado?.length ? " y de las calificaciones ciudadanas" : ""}. Nadie más ve tus resultados individuales.</p>
        </div>
      </div>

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

      <section className="rounded-2xl border border-[#E6E6E6] bg-white p-5">
        <h2 className="font-semibold">Tus resultados por habilidad</h2>
        <p className="text-xs text-[#5F5F5F]">Evidencia preliminar: una situación por habilidad no demuestra dominio. Orden: lo que más te conviene trabajar primero.</p>
        <table className="mt-3 w-full text-sm">
          <thead className="text-left text-xs text-[#5F5F5F]">
            <tr><th className="py-1">Habilidad</th><th>Nivel</th><th className="text-right">Puntaje</th></tr>
          </thead>
          <tbody>
            {resultados.map((r) => (
              <tr key={r.familia_id} className="border-t border-[#E6E6E6]">
                <td className="py-1.5">
                  {r.nombre}
                  {r.incierta && <span className="ml-1 text-xs text-[#5F5F5F]">· respondiste «No estoy seguro»</span>}
                  {r.discrepancia && <span className="ml-1 text-xs text-[#5F5F5F]">· tu autoevaluación y la situación no coinciden</span>}
                </td>
                <td className="text-xs">{NIVEL[r.nivel]}</td>
                <td className="text-right tabular-nums">{r.s === null ? "—" : Math.round(r.s)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        {Object.values(constel).map((c) => (
          <div key={c.nombre} className="rounded-2xl border border-[#E6E6E6] bg-white p-4 text-center">
            <p className="text-xl text-[#FFCD00]">{"★".repeat(c.estrellas)}<span className="text-[#E6E6E6]">{"★".repeat(5 - c.estrellas)}</span></p>
            <p className="font-medium">Constelación {c.nombre}</p>
            <p className="text-xs text-[#5F5F5F]">{c.cursos} cursos complementarios</p>
          </div>
        ))}
      </section>

      {diplomas.length > 0 && (
        <section className="rounded-2xl border border-[#E6E6E6] bg-white p-5">
          <h2 className="font-semibold">Mis diplomas</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {diplomas.map((d) => (
              <li key={d.codigo}>
                {d.programa === "fundamentos" ? "Fundamentos de la Confianza" : `Cultivando Confianza n.º ${d.numero}`} · código <b>{d.codigo}</b> · {d.emitido_en.slice(0, 10)}
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
