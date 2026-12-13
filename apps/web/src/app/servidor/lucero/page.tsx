import { connection } from "next/server";
import { ChatLucero } from "@/components/chat-lucero";
import { requerirUsuario } from "@/lib/auth";
import { casosDe } from "@/lib/casos";
import { ROLES } from "@/lib/roles";

export const instant = false;

const ESTADO: Record<string, string> = {
  en_revision: "⏳ En revisión",
  publicado: "✅ Publicado · +100 Puntos de Confianza",
  rechazado: "No publicado",
  borrador: "Borrador",
};

export default async function Page() {
  await connection();
  const u = await requerirUsuario(ROLES.funcionario);
  const casos = await casosDe(u.id);
  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="mb-4 text-2xl font-semibold">Cuéntale a Lucero</h1>
      <ChatLucero />
      {casos.length > 0 && (
        <section className="mt-10">
          <h2 className="font-semibold">Mis casos</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {casos.map((c) => (
              <li key={c.id} className="rounded bg-white p-2">
                <span className="font-medium">{c.titulo}</span> · {ESTADO[c.estado] ?? c.estado}
                {c.motivo_rechazo && <span className="text-zinc-500"> · {c.motivo_rechazo}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
