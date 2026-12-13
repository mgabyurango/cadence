import Link from "next/link";
import { usuarioActual } from "@/lib/auth";
import { contarCasosPendientes } from "@/lib/casos";
import { NOMBRE_ROL, ROLES, SECCIONES } from "@/lib/roles";

/** Barra superior: menú según el perfil y aviso de casos nuevos para la Secretaría. */
export async function Encabezado() {
  const u = await usuarioActual();
  if (!u) return null;
  const pendientes = ROLES.secretaria.includes(u.rol) ? await contarCasosPendientes() : 0;
  const secciones = SECCIONES.filter((s) => s.roles.includes(u.rol));

  return (
    <header className="border-b bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 p-3 text-sm">
        <Link href="/" className="font-semibold">⭐ Confía</Link>
        {secciones.map((s) => (
          <Link key={s.href} href={s.href} className="text-zinc-600 hover:text-zinc-900">
            {s.titulo}
            {s.href === "/secretaria/casos" && pendientes > 0 && (
              <span className="ml-1 rounded-full bg-red-600 px-1.5 text-xs text-white">{pendientes}</span>
            )}
          </Link>
        ))}
        <span className="ml-auto text-zinc-500">
          {u.nombre} · {NOMBRE_ROL[u.rol]}
        </span>
        <form action="/api/auth/salir" method="post">
          <button className="text-zinc-600 hover:text-zinc-900">Salir</button>
        </form>
      </div>
    </header>
  );
}
