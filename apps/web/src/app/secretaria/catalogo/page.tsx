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
import { requerirUsuario } from "@/lib/auth";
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
    <main className="mx-auto max-w-5xl space-y-6 p-6">
      <div>
        <div className="flex gap-4 text-sm">
          <Link href="/secretaria" className="text-[#C8102E]">← Secretaría</Link>
          <Link href="/secretaria/catalogo/matriz" className="ml-auto font-medium text-[#C8102E]">Matriz de necesidades y trazabilidad →</Link>
        </div>
        <h1 className="mt-3 text-2xl font-semibold">Catálogo académico · equipo EHS</h1>
        <p className="text-sm text-[#5F5F5F]">
          Fundamentos de la Confianza y Cultivando Confianza. El agente propone; publicar requiere validación humana, objetivos, evaluación y fuentes.
          Los cursos marcados «sintético» son de prueba.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <NuevoCursoEhs familias={FAMILIAS} />

        <section className="rounded-2xl border border-[#E6E6E6] bg-white p-5">
          <h2 className="font-semibold">Por validar ({enValidacion.length})</h2>
          {enValidacion.length === 0 && <p className="mt-2 text-sm text-[#5F5F5F]">No hay cursos esperando validación.</p>}
          <ul className="mt-2 space-y-2 text-sm">
            {enValidacion.map((c) => (
              <li key={c.id} className="rounded-lg border border-[#E6E6E6] p-2">
                <p className="font-medium">{c.nombre} <span className="text-xs text-[#5F5F5F]">{c.id} · {c.familia_id ?? "experiencia"} · {c.ua} UA</span></p>
                <BotonPublicar id={c.id} faltan={faltantesParaPublicar({ ...c, ...porId.get(c.id) })} />
              </li>
            ))}
          </ul>
          <h3 className="mt-5 text-sm font-semibold">Últimas ejecuciones del agente</h3>
          <ul className="mt-1 space-y-1 text-xs text-[#5F5F5F]">
            {ejecuciones.map((e) => (
              <li key={e.id}>
                {e.en.slice(0, 16)} · {e.tarea} · {e.entrada?.nombre ?? ""} · {e.estado === "ok" ? "ok" : `error: ${e.error}`}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="rounded-2xl border border-[#E6E6E6] bg-white p-5">
        <h2 className="font-semibold">Cobertura de Cultivando Confianza por familia</h2>
        <p className="text-xs text-[#5F5F5F]">Una familia sin oferta deja rutas incompletas; con una sola opción, la persona no puede elegir.</p>
        <table className="mt-3 w-full text-sm">
          <thead className="text-left text-xs text-[#5F5F5F]">
            <tr><th className="py-1">Familia</th><th className="text-right">Publicados</th><th className="text-right">No sintéticos</th><th className="pl-4">Estado</th></tr>
          </thead>
          <tbody>
            {cob.map((f) => (
              <tr key={f.id} className="border-t border-[#E6E6E6]">
                <td className="py-1.5">{f.id} · {f.nombre}</td>
                <td className="text-right tabular-nums">{f.publicados}</td>
                <td className="text-right tabular-nums">{f.reales}</td>
                <td className={`pl-4 text-xs ${f.estado === "cubierta" ? "" : "font-medium text-[#C8102E]"}`}>{ESTADO[f.estado]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="rounded-2xl border border-[#E6E6E6] bg-white p-5">
        <h2 className="font-semibold">Capacidad de los talleres de Fundamentos</h2>
        <p className="text-sm">
          Con {cap.talleres / 2} semanas, un taller de cada tipo por semana y 50 cupos: capacidad teórica de <b>{cap.capacidadTeorica.toLocaleString("es-CO")}</b> personas,{" "}
          <b>{cap.estimados.toLocaleString("es-CO")}</b> estimadas con 90 % de finalización. Son {cap.talleres} talleres + {cap.miercoles} miércoles = {cap.sesiones} sesiones ({cap.diferenciaMeta} menos que la referencia de 120).
        </p>
        <p className="mt-1 text-xs text-[#5F5F5F]">Supuestos no validados con el histórico de asistencia. No es una garantía.</p>
      </section>
    </main>
  );
}
