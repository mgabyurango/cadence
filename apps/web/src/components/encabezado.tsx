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
    <header className="border-b border-[#E6E6E6] bg-white">
      <div className="flex h-1">
        <span className="flex-1 bg-[#FFCD00]" />
        <span className="flex-1 bg-[#C8102E]" />
      </div>
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-2 px-6 py-3 text-sm">
        <Link href="/" className="flex items-center gap-1.5 text-base font-black tracking-tight">
          <svg viewBox="0 0 24 24" className="size-5" aria-hidden><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z" fill="#FFCD00" stroke="#C8102E" strokeWidth="1.2" strokeLinejoin="round" /></svg>
          Confía
        </Link>
        {secciones.map((s) => (
          <Link key={s.href} href={s.href} className="font-medium text-[#5F5F5F] hover:text-[#C8102E]">
            {s.titulo}
            {s.href === "/secretaria/casos" && pendientes > 0 && (
              <span className="ml-1 rounded-full bg-[#C8102E] px-1.5 text-xs text-white">{pendientes}</span>
            )}
          </Link>
        ))}
        <span className="ml-auto text-[#5F5F5F]">
          {u.nombre} · {NOMBRE_ROL[u.rol]}
        </span>
        <form action="/api/auth/salir" method="post">
          <button className="rounded-full border border-[#E6E6E6] px-3 py-1 font-medium hover:border-[#1D1D1B]">Salir</button>
        </form>
      </div>
    </header>
  );
}
