import { AvisoInstalacion } from "@/components/academico/aviso-instalacion";
import { academicoInstalado } from "@/lib/academico/instalado";
import Link from "next/link";
import { connection } from "next/server";
import { BotonPublicar, NuevoCursoEhs } from "@/components/academico/catalogo-ehs";
import { ultimasEjecuciones } from "@/lib/academico/agente";
import { cobertura, faltantesParaPublicar } from "@/lib/academico/catalogo";
import { FAMILIAS } from "@/lib/academico/datos";
import { capacidadTalleres } from "@/lib/academico/motor";
import { cursos } from "@/lib/academico/servidor";
import { Lucero } from "@/components/lucero";
import { requerirUsuario } from "@/lib/auth";
import { numero } from "@/lib/formato";
import { rows } from "@/lib/db";
import { ROLES } from "@/lib/roles";

export const instant = false;

const ESTADO: Record<string, string> = { vacio: "Sin oferta", sin_alternativa: "Una sola opción", cubierta: "Con alternativas" };

export default async function Page() {
  await connection();
  await requerirUsuario(ROLES.secretaria);
  if (!(await academicoInstalado())) return <AvisoInstalacion />;
  const [todos, ejecuciones, extra] = await Promise.all([
    cursos(),
    ultimasEjecuciones(8),
    rows<{ id: string; objetivos: string | null; justificacion_ua: string | null }>(`SELECT id, objetivos, justificacion_ua FROM academico.curso WHERE estado = 'en_validacion'`),
  ]);
  const porId = new Map(extra.map((e) => [e.id, e]));
  const cat = todos.map((c) => ({ ...c, ua: Number(c.ua) }));
  const cob = cobertura(FAMILIAS, cat);
  const enValidacion = cat.filter((c) => c.estado === "en_validacion");
  const cap = capacidadTalleres({ semanas: 36, cuposPorTaller: 50, finalizacion: 0.9 });

  return (
    <main className="mx-auto max-w-5xl space-y-12 px-5 py-8 sm:px-8">
      <div>
        <div className="flex gap-4 text-sm">
          <Link href="/secretaria" className="font-bold text-ladrillo hover:underline">← Secretaría</Link>
          <Link href="/secretaria/catalogo/matriz" className="ml-auto font-bold text-ladrillo hover:underline">Matriz de necesidades y trazabilidad →</Link>
        </div>
        <header className="mt-4 flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-bold tracking-wider text-tinta-suave uppercase">Secretaría General · equipo EHS</p>
            <h1 className="text-4xl leading-tight font-semibold">Catálogo académico · equipo EHS</h1>
            <p className="text-[17px] leading-relaxed">
              Fundamentos de la Confianza y Cultivando Confianza. El agente propone; publicar requiere validación humana, objetivos, evaluación y fuentes.
              Los cursos marcados «sintético» son de prueba.
            </p>
          </div>
          <Lucero expresion="estudiando" tamano={110} prioridad />
        </header>
      </div>

      <div className="grid gap-x-10 gap-y-12 lg:grid-cols-2">
        <NuevoCursoEhs familias={FAMILIAS} />

        <section className="border-t-[3px] border-tinta pt-3.5">
          <h2 className="text-2xl font-semibold">Por validar ({enValidacion.length})</h2>
          {enValidacion.length === 0 && (
            <div className="mt-3 flex items-center gap-3">
              <Lucero expresion="celebrando" tamano={48} />
              <p className="text-sm text-tinta-suave">No hay cursos esperando validación.</p>
            </div>
          )}
          <ul className="mt-3 text-sm">
            {enValidacion.map((c) => (
              <li key={c.id} className="space-y-1.5 border-t border-linea py-2.5">
                <p className="font-bold">{c.nombre} <span className="text-xs text-tinta-suave">{c.id} · {c.familia_id ?? "experiencia"} · {c.ua} UA</span></p>
                <BotonPublicar id={c.id} faltan={faltantesParaPublicar({ ...c, ...porId.get(c.id) })} />
              </li>
            ))}
          </ul>
          <h3 className="mt-6 border-t border-linea pt-4 font-display text-base font-semibold">Últimas ejecuciones del agente</h3>
          <ul className="mt-1 space-y-1 text-xs text-tinta-suave">
            {ejecuciones.map((e) => (
              <li key={e.id}>
                {e.en.slice(0, 16)} · {e.tarea} · {e.entrada?.nombre ?? ""} · {e.estado === "ok" ? "ok" : `error: ${e.error}`}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="border-t-[3px] border-tinta pt-3.5">
        <h2 className="text-2xl font-semibold">Cobertura de Cultivando Confianza por familia</h2>
        <p className="mt-1 text-sm text-tinta-suave">Una familia sin oferta deja rutas incompletas; con una sola opción, la persona no puede elegir.</p>
        <table className="mt-3 w-full text-sm">
          <thead className="text-left text-xs font-bold tracking-wider text-tinta-suave uppercase">
            <tr><th className="py-1">Familia</th><th className="text-right">Publicados</th><th className="text-right">No sintéticos</th><th className="pl-4">Estado</th></tr>
          </thead>
          <tbody>
            {cob.map((f) => (
              <tr key={f.id} className="border-t border-linea">
                <td className="py-1.5">{f.id} · {f.nombre}</td>
                <td className="text-right tabular-nums">{f.publicados}</td>
                <td className="text-right tabular-nums">{f.reales}</td>
                <td className={`pl-4 text-xs ${f.estado === "cubierta" ? "" : "font-bold text-ladrillo"}`}>{ESTADO[f.estado]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="border-t-[3px] border-tinta pt-3.5">
        <h2 className="text-2xl font-semibold">Capacidad de los talleres de Fundamentos</h2>
        <p className="mt-2 text-[15px] leading-relaxed">
          Con {cap.talleres / 2} semanas, un taller de cada tipo por semana y 50 cupos: capacidad teórica de <b>{numero(cap.capacidadTeorica)}</b> personas,{" "}
          <b>{numero(cap.estimados)}</b> estimadas con 90 % de finalización. Son {cap.talleres} talleres + {cap.miercoles} miércoles = {cap.sesiones} sesiones ({cap.diferenciaMeta} menos que la referencia de 120).
        </p>
        <p className="mt-1 text-xs text-tinta-suave">Supuestos no validados con el histórico de asistencia. No es una garantía.</p>
      </section>
    </main>
  );
}
