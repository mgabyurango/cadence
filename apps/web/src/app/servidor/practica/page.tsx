import Link from "next/link";
import { connection } from "next/server";
import { PracticaDelDia, type Caso } from "@/components/caso-practica";
import { Lucero } from "@/components/lucero";
import { ElementoLista, TituloSeccion } from "@/components/marca/piezas";
import { listarLecciones } from "@/lib/academico/leccion";
import { requerirUsuario } from "@/lib/auth";
import { rows } from "@/lib/db";
import { ROLES } from "@/lib/roles";

// Página que lee la base en cada visita: se renderiza al pedirla.
export const instant = false;

const CASOS_POR_DIA = 5;

/**
 * Casos del día: cada persona ve hasta 5 casos publicados que cambian cada día (hora de Bogotá).
 * El orden sale de un hash de (caso, día, persona): es estable durante el día y distinto para cada quien.
 */
function casosDelDia(personaId: string) {
  return rows<Caso>(
    `SELECT c.id, c.titulo, c.situacion, c.canal, c.referencia_manual,
            json_agg(json_build_object('id', o.id, 'texto', o.texto, 'es_mejor', o.es_mejor, 'explicacion', o.explicacion) ORDER BY o.id) AS opciones
     FROM core.caso c JOIN core.caso_opcion o ON o.caso_id = c.id
     WHERE c.estado = 'publicado' AND c.uso IS DISTINCT FROM 'leccion' -- los casos de lecciones se juegan dentro de su lección
     GROUP BY c.id
     ORDER BY md5(c.id::text || ':' || (now() AT TIME ZONE 'America/Bogota')::date::text || ':' || $1::text)
     LIMIT $2::int`,
    [personaId, CASOS_POR_DIA],
  );
}

const PESTANAS = [
  { id: "casos", texto: "Casos del día" },
  { id: "lecciones", texto: "Lecciones" },
] as const;

export default async function Practica({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  await connection();
  const u = await requerirUsuario(ROLES.funcionario);
  const ver = (await searchParams).ver === "lecciones" ? "lecciones" : "casos";
  const [lecciones, casos] = await Promise.all([
    ver === "lecciones" ? listarLecciones(u.id).catch(() => []) : Promise.resolve([]), // si la base aún no tiene db/013, no hay lecciones
    ver === "casos" ? casosDelDia(u.id) : Promise.resolve([]),
  ]);

  return (
    <main className="mx-auto max-w-3xl space-y-8 px-5 py-8 sm:px-8">
      <Link href="/" className="text-sm font-bold text-ladrillo hover:underline">← Inicio</Link>
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-xl space-y-3">
          <p className="text-xs font-bold tracking-wider text-tinta-suave uppercase">Práctica</p>
          <h1 className="text-4xl leading-tight font-semibold sm:text-5xl">Practica un poco cada día</h1>
          <p className="text-[17px] leading-relaxed">
            Situaciones cortas de tu trabajo diario. Equivocarte aquí no cuenta: es para aprender, sin vidas ni tiempo límite.
          </p>
        </div>
        <Lucero expresion="motivada" tamano={96} className="shrink-0" />
      </header>

      <nav aria-label="Qué practicar" className="flex gap-2">
        {PESTANAS.map((p) => (
          <Link
            key={p.id}
            href={`/servidor/practica?ver=${p.id}`}
            aria-current={ver === p.id ? "page" : undefined}
            className={`rounded-full px-5 py-2.5 font-display text-[15px] font-semibold ${
              ver === p.id ? "bg-tinta text-white" : "bg-arena text-tinta hover:bg-linea"
            }`}
          >
            {p.texto}
          </Link>
        ))}
      </nav>

      {ver === "casos" && (
        <section className="space-y-5">
          <TituloSeccion titulo="Casos del día" detalle="Casos que contaron otros servidores y revisó el equipo. Mañana salen otros." />
          {casos.length > 0 ? (
            <PracticaDelDia casos={casos} />
          ) : (
            <p className="flex items-center gap-3 text-[17px]">
              <Lucero expresion="confundida" tamano={56} /> Todavía no hay casos publicados para practicar.
            </p>
          )}
        </section>
      )}

      {ver === "lecciones" && (
        <section className="space-y-5">
          <TituloSeccion titulo="Lecciones" detalle="Fundamentos de la Confianza, paso a paso." />
          {lecciones.length > 0 ? (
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
          ) : (
            <p className="flex items-center gap-3 text-[17px]">
              <Lucero expresion="estudiando" tamano={56} /> Todavía no hay lecciones publicadas.
            </p>
          )}
        </section>
      )}
    </main>
  );
}
