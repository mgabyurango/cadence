import Link from "next/link";
import { connection } from "next/server";
import { ChatLucero } from "@/components/chat-lucero";
import { Lucero } from "@/components/lucero";
import { Luz, TituloSeccion } from "@/components/marca/piezas";
import { requerirUsuario } from "@/lib/auth";
import { casosDe } from "@/lib/casos";
import { ROLES } from "@/lib/roles";

export const instant = false;

const ESTADO: Record<string, { texto: string; clase: string }> = {
  en_revision: { texto: "En revisión", clase: "bg-lucero-claro text-tinta" },
  publicado: { texto: "Publicado", clase: "bg-cerro-claro text-cerro-oscuro" },
  rechazado: { texto: "No publicado", clase: "bg-arena text-tinta" },
  borrador: { texto: "Borrador", clase: "bg-arena text-tinta" },
};

export default async function Page() {
  await connection();
  const u = await requerirUsuario(ROLES.funcionario);
  const casos = await casosDe(u.id);
  return (
    <main className="mx-auto max-w-3xl space-y-10 px-5 py-8 sm:px-8">
      <Link href="/" className="text-sm font-bold text-ladrillo hover:underline">← Inicio</Link>
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-xl space-y-3">
          <p className="text-xs font-bold tracking-wider text-tinta-suave uppercase">Cuéntale a Lucero</p>
          <h1 className="text-4xl leading-tight font-semibold sm:text-5xl">Tu caso puede enseñarle a otros</h1>
          <p className="text-[17px] leading-relaxed">Cuéntame algo que te pasó atendiendo. Lo convierto en una lección y, si el equipo lo publica, ganas 100 Puntos de Confianza <Luz />.</p>
        </div>
        <Lucero expresion="motivada" tamano={110} />
      </header>
      <ChatLucero />
      {casos.length > 0 && (
        <section className="space-y-4">
          <TituloSeccion titulo="Mis casos" />
          <ul>
            {casos.map((c) => {
              const e = ESTADO[c.estado] ?? { texto: c.estado, clase: "bg-arena text-tinta" };
              return (
                <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-linea py-3">
                  <span className="flex-1 font-display text-lg font-semibold">{c.titulo}</span>
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${e.clase}`}>{e.texto}</span>
                  {c.motivo_rechazo && <span className="w-full text-sm text-tinta-suave">{c.motivo_rechazo}</span>}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </main>
  );
}
