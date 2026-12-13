import Link from "next/link";
import { usuarioActual } from "@/lib/auth";
import { contarCasosPendientes } from "@/lib/casos";
import { NOMBRE_ROL, ROLES, SECCIONES } from "@/lib/roles";
import { Lucero } from "@/components/lucero";

/** Barra superior: menú según el perfil y aviso de casos nuevos para la Secretaría. */
export async function Encabezado() {
  const u = await usuarioActual();
  if (!u) return null;
  const pendientes = ROLES.secretaria.includes(u.rol) ? await contarCasosPendientes() : 0;
  const secciones = SECCIONES.filter((s) => s.roles.includes(u.rol));

  return (
    <header className="border-b border-[#E6E6E6] bg-white">
      <div className="flex h-1">
        <span className="flex-1 bg-[#FFC233]" />
        <span className="flex-1 bg-[#C4472D]" />
      </div>
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-2 px-6 py-3 text-sm">
        <Link href="/" className="flex items-center gap-1.5 text-base font-black tracking-tight">
          <Lucero expresion="feliz" tamano={28} prioridad />
          Confía
        </Link>
        {secciones.map((s) => (
          <Link key={s.href} href={s.href} className="font-medium text-[#55586B] hover:text-[#C4472D]">
            {s.titulo}
            {s.href === "/secretaria/casos" && pendientes > 0 && (
              <span className="ml-1 rounded-full bg-[#C4472D] px-1.5 text-xs text-white">{pendientes}</span>
            )}
          </Link>
        ))}
        <span className="ml-auto text-[#55586B]">
          {u.nombre} · {NOMBRE_ROL[u.rol]}
        </span>
        <form action="/api/auth/salir" method="post">
          <button className="rounded-full border border-[#E6E6E6] px-3 py-1 font-medium hover:border-[#1E2235]">Salir</button>
        </form>
      </div>
    </header>
  );
}
