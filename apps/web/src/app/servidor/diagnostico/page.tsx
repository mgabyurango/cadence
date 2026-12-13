import { AvisoInstalacion } from "@/components/academico/aviso-instalacion";
import { academicoInstalado } from "@/lib/academico/instalado";
import Link from "next/link";
import { connection } from "next/server";
import { DiagnosticoForm } from "@/components/academico/diagnostico-form";
import { FundamentosPanel } from "@/components/academico/fundamentos-panel";
import { Lucero } from "@/components/lucero";
import { PanelAccion } from "@/components/marca/piezas";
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
    <main className="mx-auto max-w-4xl space-y-10 px-5 py-8 sm:px-8">
      <Link href="/" className="text-sm font-bold text-ladrillo hover:underline">← Inicio</Link>
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-xl space-y-3">
          <p className="text-xs font-bold tracking-wider text-tinta-suave uppercase">Tu formación</p>
          <h1 className="text-4xl leading-tight font-semibold sm:text-5xl">{f.completo ? "Diagnóstico y ruta" : "Empieza por la base"}</h1>
          <p className="text-[17px] leading-relaxed">
            {f.completo
              ? "50 preguntas: tómate tu tiempo, puedes pausar y seguir después. No es una evaluación de desempeño ni psicológica: me sirve para recomendarte cursos. Tus resultados son privados."
              : "Antes del diagnóstico va Fundamentos de la Confianza: lo hacen todas las personas que atienden a la ciudadanía."}
          </p>
        </div>
        <Lucero expresion="estudiando" tamano={120} prioridad />
      </header>

      {!f.completo ? (
        <FundamentosPanel
          cursos={f.cursos.map((c) => ({ id: c.id, nombre: c.nombre, categoria: c.categoria, taller: c.taller }))}
          aprobados={f.aprobados}
          integradora={f.integradora}
          diploma={f.diploma}
        />
      ) : ruta && !nuevo ? (
        <PanelAccion titulo="Ya tienes una ruta Cultivando Confianza." expresion="motivada" accion={{ texto: "Ver mi ruta", href: "/servidor/ruta" }}>
          <p>
            ¿Cambió tu trabajo o quieres revisar tus prioridades?{" "}
            <Link href="/servidor/diagnostico?nuevo=1" className="font-bold underline">Haz un nuevo diagnóstico</Link>. Crea una ruta nueva; lo que ya aprobaste se conserva.
          </p>
        </PanelAccion>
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
