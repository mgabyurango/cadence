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
    <header className="border-b border-linea bg-papel">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3 text-sm sm:px-8">
        <Link href="/" className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marca/simbolo.svg" alt="" width={32} height={32} />
          <span className="font-display text-[15px] leading-none font-semibold">Cuidadores<br />de la Confianza</span>
        </Link>
        <nav className="flex flex-wrap gap-x-5 gap-y-1">
          {secciones.map((s) => (
            <Link key={s.href} href={s.href} className="font-medium text-tinta hover:text-ladrillo">
              {s.titulo}
              {s.href === "/secretaria/casos" && pendientes > 0 && (
                <span className="ml-1 rounded-full bg-ladrillo px-1.5 text-xs font-bold text-white">{pendientes}</span>
              )}
            </Link>
          ))}
        </nav>
        <span className="ml-auto text-tinta-suave">
          {u.nombre} · {NOMBRE_ROL[u.rol]}
        </span>
        <form action="/api/auth/salir" method="post">
          <button className="rounded-full bg-arena px-3.5 py-1.5 font-bold hover:bg-linea">Salir</button>
        </form>
      </div>
    </header>
  );
}
