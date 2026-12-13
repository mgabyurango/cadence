import Link from "next/link";
import { connection } from "next/server";
import { Lucero } from "@/components/lucero";
import { SesionOferta } from "@/components/inscribete";
import { requerirUsuario } from "@/lib/auth";
import { ofertaCursos } from "@/lib/cursos";
import { ROLES } from "@/lib/roles";

export const instant = false;

export default async function Cursos() {
  await connection();
  const u = await requerirUsuario(ROLES.funcionario);
  const sesiones = await ofertaCursos(u.id);
  return (
    <main className="mx-auto max-w-5xl space-y-10 px-5 py-8 sm:px-8">
      <Link href="/" className="text-sm font-bold text-ladrillo hover:underline">← Inicio</Link>
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-xl space-y-3">
          <p className="text-xs font-bold tracking-wider text-tinta-suave uppercase">Cursos</p>
          <h1 className="text-4xl leading-tight font-semibold sm:text-5xl">Oferta de cursos</h1>
          <p className="text-[17px] leading-relaxed">Todas las sesiones que vienen. La inscripción se hace en la página de reservas de cada sesión.</p>
        </div>
        <Lucero expresion="estudiando" tamano={110} />
      </header>
      {sesiones.length > 0 ? (
        <div className="grid gap-x-8 gap-y-8 [grid-template-columns:repeat(auto-fit,minmax(240px,1fr))]">
          {sesiones.map((s) => <SesionOferta key={s.id} s={s} />)}
        </div>
      ) : (
        <p className="flex items-center gap-3 text-[17px]"><Lucero expresion="confundida" tamano={56} /> Por ahora no hay sesiones abiertas.</p>
      )}
    </main>
  );
}
