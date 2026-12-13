import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { AvisoInstalacion } from "@/components/academico/aviso-instalacion";
import { LeccionJugador } from "@/components/academico/leccion-jugador";
import { academicoInstalado } from "@/lib/academico/instalado";
import { cargarLeccion } from "@/lib/academico/leccion";
import { requerirUsuario } from "@/lib/auth";
import { ROLES } from "@/lib/roles";

export const instant = false;

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const u = await requerirUsuario(ROLES.funcionario);
  if (!(await academicoInstalado())) return <AvisoInstalacion />;
  const { id } = await params;
  const leccion = await cargarLeccion(decodeURIComponent(id), u.id).catch(() => null);
  if (!leccion) notFound();

  return (
    <main className="mx-auto max-w-2xl space-y-8 px-5 py-8 sm:px-8">
      <Link href="/servidor/practica" className="text-sm font-bold text-ladrillo hover:underline">← Práctica</Link>
      <header className="space-y-2">
        <p className="text-xs font-bold tracking-wider text-tinta-suave uppercase">
          {leccion.cursoId} · {leccion.cursoNombre} · Unidad {leccion.unidad}
        </p>
        <h1 className="text-4xl leading-tight font-semibold">{leccion.titulo}</h1>
        <p className="text-[17px] leading-relaxed">{leccion.objetivo}</p>
        <p className="text-sm text-tinta-suave">Unos {leccion.minutos} minutos. En las lecciones equivocarse no cuenta: es para aprender.</p>
        {leccion.estado !== "publicado" && (
          <p className="rounded-2xl bg-arena px-4 py-3 text-sm">Contenido de prueba: el equipo EHS todavía lo está revisando.</p>
        )}
      </header>
      <LeccionJugador leccion={leccion} />
    </main>
  );
}
