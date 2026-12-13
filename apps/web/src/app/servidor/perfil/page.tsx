import Link from "next/link";
import { connection } from "next/server";
import { Trayectoria } from "@/components/trayectoria";
import { requerirUsuario } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { anios } from "@/lib/tablero";

export const instant = false;

export default async function Page() {
  await connection();
  const usuario = await requerirUsuario(ROLES.funcionario);
  const anio = (await anios())[0];
  return (
    <main className="min-h-screen bg-[#F5F5F2] text-[#1D1D1B]">
      <div className="mx-auto max-w-4xl px-6 py-8">
        <Link href="/" className="text-sm text-[#5F5F5F] hover:text-[#1D1D1B]">← Inicio</Link>
        <h1 className="mt-2 text-2xl font-semibold">Mi perfil</h1>
        <div className="mt-4">
          <Trayectoria personaId={usuario.id} anio={anio} propia />
        </div>
        <p className="mt-6 text-sm text-[#5F5F5F]">
          Por construir (Persona 2): Luces y racha, mis calificaciones ciudadanas (privadas) con el resumen de Lucero, mi liga y mi compicuidador.
        </p>
      </div>
    </main>
  );
}
