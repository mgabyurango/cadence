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
        <Link href="/" className="order-1 flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marca/simbolo.svg" alt="" width={32} height={32} />
          <span className="font-display text-[15px] leading-none font-semibold">Cuidadores<br />de la Confianza</span>
        </Link>
        {/* En celular: segunda fila que se desliza de lado; en computador: en la misma fila */}
        <nav className="order-3 -mx-5 flex w-[calc(100%+2.5rem)] gap-x-5 overflow-x-auto px-5 whitespace-nowrap [scrollbar-width:none] sm:-mx-8 sm:w-[calc(100%+4rem)] sm:px-8 lg:order-2 lg:mx-0 lg:w-auto lg:flex-wrap lg:gap-y-1 lg:overflow-visible lg:px-0">
          {secciones.map((s) => (
            <Link key={s.href} href={s.href} className="py-1 font-medium text-tinta hover:text-ladrillo">
              {s.titulo}
              {s.href === "/secretaria/casos" && pendientes > 0 && (
                <span className="ml-1 rounded-full bg-ladrillo px-1.5 text-xs font-bold text-white">{pendientes}</span>
              )}
            </Link>
          ))}
        </nav>
        <span className="order-3 ml-auto hidden text-tinta-suave lg:inline">
          {u.nombre} · {NOMBRE_ROL[u.rol]}
        </span>
        <form action="/api/auth/salir" method="post" className="order-2 ml-auto lg:order-4 lg:ml-0">
          <button className="rounded-full bg-arena px-3.5 py-1.5 font-bold hover:bg-linea">Salir</button>
        </form>
      </div>
    </header>
  );
}
