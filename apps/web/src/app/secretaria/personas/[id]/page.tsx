import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Trayectoria } from "@/components/trayectoria";
import { requerirUsuario } from "@/lib/auth";
import { rows } from "@/lib/db";
import { ROLES } from "@/lib/roles";
import { anios } from "@/lib/tablero";

export const instant = false;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function Persona({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await connection();
  const usuario = await requerirUsuario(ROLES.entidad);
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  // El enlace de entidad solo ve a personas de su entidad.
  if (usuario.rol === "enlace_entidad") {
    const [ok] = await rows(`SELECT 1 FROM core.vinculacion WHERE persona_id = $1 AND entidad_id = $2 AND hasta IS NULL`, [id, usuario.entidadId]);
    if (!ok) notFound();
  }
  const sp = await searchParams;
  const anio = Number(sp.anio) || (await anios())[0];
  const volver = usuario.rol === "enlace_entidad" ? `/entidad/${usuario.entidadId}` : `/secretaria/personas?anio=${anio}`;

  return (
    <main className="min-h-screen bg-papel text-tinta">
      <div className="mx-auto max-w-4xl px-5 py-8 sm:px-8">
        <Link href={volver} className="text-sm font-bold text-ladrillo hover:underline">← Volver</Link>
        <div className="mt-4">
          <Trayectoria personaId={id} anio={anio} />
        </div>
      </div>
    </main>
  );
}
