import { connection } from "next/server";
import { EnvioMasivo, type FilaInforme } from "@/components/informe/envio-masivo";
import { requerirUsuario } from "@/lib/auth";
import { correoHabilitado } from "@/lib/correo";
import { rows } from "@/lib/db";
import { diagnosticoEntidad } from "@/lib/diagnostico";
import { tablaInformesExiste, ultimosInformes } from "@/lib/informes";
import { ROLES } from "@/lib/roles";
import { anios, porEntidad } from "@/lib/tablero";

export const instant = false;

export default async function Informes({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await connection();
  await requerirUsuario(ROLES.secretaria);
  const sp = await searchParams;
  const lista = await anios();
  const anio = lista.includes(Number(sp.anio)) ? Number(sp.anio) : lista[0];
  const [entidades, informes, enlaces] = await Promise.all([
    porEntidad({ anio, sector: null, entidadId: null }),
    ultimosInformes(),
    rows<{ entidad_id: number; n: number }>(
      `SELECT r.entidad_id, count(DISTINCT p.correo)::int AS n FROM core.rol_usuario r JOIN core.persona p ON p.id = r.persona_id
       WHERE r.rol = 'enlace_entidad' AND p.correo IS NOT NULL GROUP BY 1`,
    ),
  ]);
  const porEnt = new Map(informes.filter((i) => i.anio === anio).map((i) => [i.entidad_id, i]));
  const nEnlaces = new Map(enlaces.map((e) => [e.entidad_id, e.n]));
  const filas: FilaInforme[] = entidades
    .map((e) => ({
      id: e.entidad_id,
      nombre: e.entidad,
      sector: e.sector ?? "Sin sector",
      pct: e.pct,
      estado: diagnosticoEntidad(e).estado,
      enlaces: nEnlaces.get(e.entidad_id) ?? 0,
      informe: porEnt.get(e.entidad_id) ?? null,
    }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  return <EnvioMasivo anio={anio} filas={filas} correoReal={correoHabilitado()} migracionPendiente={!(await tablaInformesExiste())} />;
}
