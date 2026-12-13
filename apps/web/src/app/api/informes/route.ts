import { usuarioApi } from "@/lib/auth";
import { generarInforme } from "@/lib/informes";
import { ROLES } from "@/lib/roles";

// POST /api/informes  { entidadId, anio }  → genera con IA y guarda el informe de una entidad
export async function POST(request: Request) {
  const u = await usuarioApi(ROLES.secretaria);
  if (u instanceof Response) return u;
  const body = (await request.json().catch(() => null)) as { entidadId?: unknown; anio?: unknown } | null;
  const entidadId = Number(body?.entidadId);
  const anio = Number(body?.anio);
  if (!Number.isInteger(entidadId) || !Number.isInteger(anio)) return Response.json({ error: "Faltan entidadId y anio" }, { status: 400 });
  try {
    return Response.json(await generarInforme(entidadId, anio, u.id));
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "No se pudo generar el informe" }, { status: 502 });
  }
}
