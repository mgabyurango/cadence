import Link from "next/link";
import { requerirUsuario } from "@/lib/auth";
import { contarCasosPendientes } from "@/lib/casos";
import { NOMBRE_ROL, ROLES, SECCIONES, type Rol } from "@/lib/roles";
import { Lucero } from "@/components/lucero";

export const instant = false;

const TODOS = Object.keys(NOMBRE_ROL) as Rol[];

export default async function Home({ searchParams }: { searchParams: Promise<{ sin_acceso?: string }> }) {
  const u = await requerirUsuario(TODOS);
  const { sin_acceso } = await searchParams;
  const pendientes = ROLES.secretaria.includes(u.rol) ? await contarCasosPendientes() : 0;
  const secciones = SECCIONES.filter((s) => s.roles.includes(u.rol));

  return (
    <main className="mx-auto max-w-3xl p-8">
      <div className="flex items-center gap-4">
        <Lucero expresion="feliz" tamano={80} prioridad />
        <div>
          <h1 className="text-3xl font-semibold">Hola, {u.nombre.split(" ")[0]}</h1>
          <p className="mt-1 text-zinc-600">{NOMBRE_ROL[u.rol]}{u.entidad && ` · ${u.entidad}`}</p>
        </div>
      </div>
      {sin_acceso && <p className="mt-4 rounded bg-white p-3 text-sm text-red-600">Esa sección no está disponible para tu perfil.</p>}
      {pendientes > 0 && (
        <Link href="/secretaria/casos" className="mt-4 flex items-center gap-3 rounded-xl border border-red-200 bg-white p-4">
          <Lucero expresion="emocionada" tamano={40} />
          <span>Hay <b>{pendientes}</b> {pendientes === 1 ? "caso nuevo" : "casos nuevos"} de funcionarios esperando revisión</span>
        </Link>
      )}
      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        {secciones.map((v) => (
          <Link key={v.href} href={v.href} className="rounded-xl border border-amber-200 bg-white p-4 hover:border-amber-400">
            <p className="font-medium">{v.titulo}</p>
            <p className="text-sm text-zinc-500">{v.desc}</p>
          </Link>
        ))}
      </div>
    </main>
  );
}
