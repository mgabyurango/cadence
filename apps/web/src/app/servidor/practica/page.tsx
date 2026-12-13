import Link from "next/link";
import { connection } from "next/server";
import { CasoPractica, type Caso } from "@/components/caso-practica";
import { Lucero } from "@/components/lucero";
import { ElementoLista, TituloSeccion } from "@/components/marca/piezas";
import { listarLecciones } from "@/lib/academico/leccion";
import { requerirUsuario } from "@/lib/auth";
import { rows } from "@/lib/db";
import { ROLES } from "@/lib/roles";

// Página que lee la base en cada visita: se renderiza al pedirla.
export const instant = false;

export default async function Practica() {
  await connection();
  const u = await requerirUsuario(ROLES.funcionario);
  const [lecciones, casos] = await Promise.all([
    listarLecciones(u.id).catch(() => []), // si la base aún no tiene db/013, la página sigue con los casos
    rows<Caso>(`
      SELECT c.id, c.titulo, c.situacion, c.canal, c.referencia_manual,
             json_agg(json_build_object('id', o.id, 'texto', o.texto, 'es_mejor', o.es_mejor, 'explicacion', o.explicacion) ORDER BY o.id) AS opciones
      FROM core.caso c JOIN core.caso_opcion o ON o.caso_id = c.id
      WHERE c.estado = 'publicado' AND c.uso IS DISTINCT FROM 'leccion' -- los casos de lecciones se juegan dentro de su lección
      GROUP BY c.id ORDER BY c.id LIMIT 5`),
  ]);

  return (
    <main className="mx-auto max-w-3xl space-y-10 px-5 py-8 sm:px-8">
      <Link href="/" className="text-sm font-bold text-ladrillo hover:underline">← Inicio</Link>
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-xl space-y-3">
          <p className="text-xs font-bold tracking-wider text-tinta-suave uppercase">Práctica</p>
          <h1 className="text-4xl leading-tight font-semibold sm:text-5xl">Casos de la vida real</h1>
          <p className="text-[17px] leading-relaxed">
            Situaciones cortas de tu trabajo diario. Equivocarte aquí no cuenta: es para aprender, sin vidas ni tiempo límite.
          </p>
        </div>
        <Lucero expresion="motivada" tamano={110} />
      </header>

      {lecciones.length > 0 && (
        <section className="space-y-5">
          <TituloSeccion titulo="Lecciones" detalle="Fundamentos de la Confianza, paso a paso." />
          <div className="grid gap-6 sm:grid-cols-2">
            {lecciones.map((l) => (
              <ElementoLista
                key={l.id}
                tema="tecnica"
                etiqueta={`${l.curso_id} · Unidad ${l.unidad}${l.completada ? " · Terminada" : ""}`}
                titulo={l.titulo}
                detalle={`Unos ${l.minutos} minutos${l.estado !== "publicado" ? " · En revisión por EHS" : ""}`}
                accion={{ texto: l.completada ? "Repetir" : "Empezar", href: `/servidor/leccion/${encodeURIComponent(l.id)}` }}
              />
            ))}
          </div>
        </section>
      )}

      {casos.length > 0 && (
        <section className="space-y-5">
          <TituloSeccion titulo="Casos de la comunidad" detalle="Casos que contaron otros servidores y revisó el equipo." />
          {casos.map((c) => (
            <CasoPractica key={c.id} caso={c} />
          ))}
        </section>
      )}
    </main>
  );
}
