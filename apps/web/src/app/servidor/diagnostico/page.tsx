import { AvisoInstalacion } from "@/components/academico/aviso-instalacion";
import { academicoInstalado } from "@/lib/academico/instalado";
import Link from "next/link";
import { connection } from "next/server";
import { DiagnosticoForm } from "@/components/academico/diagnostico-form";
import { FundamentosPanel } from "@/components/academico/fundamentos-panel";
import { Lucero } from "@/components/lucero";
import { CANALES_A03, FAMILIAS, FRECUENCIA_A04, FUNCIONES_A05, MODALIDADES_D02, OPCIONES_MOTIVACION, OPCIONES_REFLEXION, PREGUNTAS_MOTIVACION, ROLES_A02 } from "@/lib/academico/datos";
import { bancoActivo, borrador, fundamentosDe, rutaVigente } from "@/lib/academico/servidor";
import { requerirUsuario } from "@/lib/auth";
import { rows } from "@/lib/db";
import { ROLES } from "@/lib/roles";

export const instant = false;

export default async function Page({ searchParams }: { searchParams: Promise<{ nuevo?: string }> }) {
  await connection();
  const u = await requerirUsuario(ROLES.funcionario);
  if (!(await academicoInstalado())) return <AvisoInstalacion />;
  const { nuevo } = await searchParams;
  const [f, ruta] = await Promise.all([fundamentosDe(u.id), rutaVigente(u.id)]);

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-6">
      <Link href="/" className="text-sm text-[#C8102E]">← Inicio</Link>
      <div className="flex items-center gap-4">
        <Lucero expresion="estudiando" tamano={80} prioridad />
        <div>
          <h1 className="text-2xl font-semibold">Diagnóstico y ruta</h1>
          <p className="text-sm text-[#5F5F5F]">
            50 preguntas: tómate tu tiempo, puedes pausar y seguir después. No es una evaluación de desempeño ni psicológica: me sirve para recomendarte cursos. Tus resultados son privados.
          </p>
        </div>
      </div>

      {!f.completo ? (
        <FundamentosPanel
          cursos={f.cursos.map((c) => ({ id: c.id, nombre: c.nombre, categoria: c.categoria, taller: c.taller }))}
          aprobados={f.aprobados}
          integradora={f.integradora}
          diploma={f.diploma}
        />
      ) : ruta && !nuevo ? (
        <section className="rounded-2xl border border-[#E6E6E6] bg-white p-5">
          <p>Ya tienes una ruta Cultivando Confianza.</p>
          <div className="mt-3 flex gap-3">
            <Link href="/servidor/ruta" className="rounded-full bg-[#C8102E] px-4 py-2 text-sm font-semibold text-white">Ver mi ruta</Link>
            <Link href="/servidor/diagnostico?nuevo=1" className="rounded-full border border-[#E6E6E6] px-4 py-2 text-sm">Hacer un nuevo diagnóstico</Link>
          </div>
          <p className="mt-3 text-xs text-[#5F5F5F]">Un nuevo diagnóstico crea una ruta nueva; lo que ya aprobaste se conserva.</p>
        </section>
      ) : (
        <Formulario personaId={u.id} />
      )}
    </main>
  );
}

async function Formulario({ personaId }: { personaId: string }) {
  const [banco, b, entidades] = await Promise.all([
    bancoActivo(),
    borrador(personaId),
    rows<{ id: number; nombre: string }>(`SELECT id, nombre FROM core.entidad WHERE activa ORDER BY nombre`),
  ]);
  return (
    <DiagnosticoForm
      datos={{
        preguntas: banco.questions.map((q) => ({ id: q.id, family: q.family, text: q.text, options: q.options.map((o) => ({ id: o.id, text: o.text })), reflection: q.reflection })),
        familias: FAMILIAS,
        opcionesReflexion: OPCIONES_REFLEXION,
        preguntasMotivacion: PREGUNTAS_MOTIVACION,
        opcionesMotivacion: OPCIONES_MOTIVACION,
        entidades,
        roles: ROLES_A02,
        canales: CANALES_A03,
        frecuencias: FRECUENCIA_A04,
        funciones: FUNCIONES_A05,
        modalidades: MODALIDADES_D02,
        semilla: personaId,
      }}
      inicial={b ? { contexto: b.contexto as never, ...(b.respuestas as object) } : null}
    />
  );
}
