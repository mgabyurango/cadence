import Link from "next/link";
import { connection } from "next/server";
import { Lucero } from "@/components/lucero";
import { Cifras, TituloSeccion } from "@/components/marca/piezas";
import { Trayectoria } from "@/components/trayectoria";
import { CompiCuidado, LigaSemana, RachaSemanal } from "@/components/comunidad";
import { requerirUsuario } from "@/lib/auth";
import { rows } from "@/lib/db";
import { numero } from "@/lib/formato";
import { ROLES } from "@/lib/roles";
import { anios } from "@/lib/tablero";
import { compi as compiDe, liga as ligaDe, racha as rachaDe } from "@/lib/comunidad";

export const instant = false;

export default async function Page({ searchParams }: { searchParams: Promise<{ compi?: string }> }) {
  await connection();
  const usuario = await requerirUsuario(ROLES.funcionario);
  const { compi: aviso } = await searchParams;
  const anio = (await anios())[0];
  const [[luces], [ciudadania], comentarios, racha, compi] = await Promise.all([
    rows<{ luces: number }>(`SELECT coalesce(sum(luces), 0)::int AS luces FROM core.evento_luces WHERE persona_id = $1`, [usuario.id]),
    rows<{ n: number; trato: number | null; resuelto: number | null }>(
      `SELECT count(*)::int AS n, round(avg(trato), 1)::float AS trato,
              round(100.0 * avg(CASE WHEN resuelto THEN 1 ELSE 0 END) FILTER (WHERE resuelto IS NOT NULL))::float AS resuelto
       FROM core.calificacion_ciudadana WHERE persona_id = $1 AND en > now() - interval '90 days'`,
      [usuario.id],
    ),
    rows<{ comentario: string; en: string }>(
      `SELECT comentario, to_char(en AT TIME ZONE 'America/Bogota', 'DD/MM/YYYY') AS en FROM core.calificacion_ciudadana
       WHERE persona_id = $1 AND trato >= 4 AND coalesce(trim(comentario), '') <> '' ORDER BY en DESC LIMIT 2`,
      [usuario.id],
    ),
    rachaDe(usuario.id),
    compiDe(usuario.id),
  ]);
  const liga = await ligaDe(usuario.id, usuario.entidadId, compi?.id ?? null);

  return (
    <main className="mx-auto max-w-4xl space-y-12 px-5 py-8 sm:px-8">
      <Link href="/" className="text-sm font-bold text-ladrillo hover:underline">← Inicio</Link>
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div className="space-y-2">
          <p className="text-xs font-bold tracking-wider text-tinta-suave uppercase">Mi perfil</p>
          <h1 className="text-4xl font-semibold sm:text-5xl">Lo que llevas</h1>
        </div>
        <Lucero expresion="motivada" tamano={110} prioridad />
      </header>

      <Cifras
        items={[
          { valor: numero(luces?.luces ?? 0), texto: "Puntos de Confianza ganados." },
          { valor: numero(ciudadania?.n ?? 0), texto: "calificaciones de la ciudadanía en los últimos 90 días." },
          ...(ciudadania?.trato != null ? [{ valor: String(ciudadania.trato).replace(".", ","), texto: "nota promedio de trato (de 1 a 5)." }] : []),
          ...(ciudadania?.resuelto != null ? [{ valor: `${ciudadania.resuelto} %`, texto: "dice que le resolviste lo que necesitaba." }] : []),
        ]}
      />

      <RachaSemanal racha={racha} />

      {liga && <LigaSemana liga={liga} compiNombre={compi?.nombre} />}

      <CompiCuidado compi={compi} aviso={aviso} />

      <Trayectoria personaId={usuario.id} anio={anio} propia />

      <section className="space-y-4">
        <TituloSeccion titulo="Lo que dice la ciudadanía" detalle="Solo lo ves tú. Tu entidad ve promedios de 5 o más personas, nunca tus notas." />
        {comentarios.length === 0 ? (
          <p className="flex items-center gap-3 text-[15px]">
            <Lucero expresion="pensativa" tamano={48} /> Todavía no hay comentarios. Cuando la ciudadanía te califique con tu QR, aquí verás lo que más valoran.
          </p>
        ) : (
          comentarios.map((c) => (
            <figure key={c.en + c.comentario} className="border-t border-linea pt-4">
              <blockquote className="font-display text-2xl leading-snug">«{c.comentario}»</blockquote>
              <figcaption className="mt-2 text-sm text-tinta-suave">Ciudadano/a · {c.en}</figcaption>
            </figure>
          ))
        )}
      </section>
    </main>
  );
}
