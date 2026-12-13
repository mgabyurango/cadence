import Link from "next/link";
import { connection } from "next/server";
import { requerirUsuario } from "@/lib/auth";
import { rows } from "@/lib/db";
import { ROLES } from "@/lib/roles";
import { CasoPractica, type Caso } from "@/components/caso-practica";

// Página que lee la base en cada visita: se renderiza al pedirla.
export const instant = false;

export default async function Practica() {
  await connection();
  await requerirUsuario(ROLES.funcionario);
  const casos = await rows<Caso>(`
    SELECT c.id, c.titulo, c.situacion, c.canal, c.referencia_manual,
           json_agg(json_build_object('id', o.id, 'texto', o.texto, 'es_mejor', o.es_mejor, 'explicacion', o.explicacion) ORDER BY o.id) AS opciones
    FROM core.caso c JOIN core.caso_opcion o ON o.caso_id = c.id
    WHERE c.estado = 'publicado'
    GROUP BY c.id ORDER BY c.id LIMIT 5`);

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-8">
      <Link href="/" className="text-sm text-amber-700">← Inicio</Link>
      <h1 className="text-2xl font-semibold">Liga Confía · casos de hoy</h1>
      {casos.map((c) => (
        <CasoPractica key={c.id} caso={c} />
      ))}
      <p className="text-sm text-zinc-500">Por construir (Persona 2): guardar intentos, Luces, racha y liga semanal. Ver TAREAS.md.</p>
    </main>
  );
}
