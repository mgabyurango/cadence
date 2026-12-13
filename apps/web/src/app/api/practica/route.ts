import { usuarioApi } from "@/lib/auth";
import { registrarPractica } from "@/lib/comunidad";
import { ROLES } from "@/lib/roles";

/** Guarda una respuesta de la práctica diaria. Body: { casoId, opcionId }. Respuesta: { puntos } (10 la primera vez por caso). */
export async function POST(request: Request) {
  const u = await usuarioApi(ROLES.funcionario);
  if (u instanceof Response) return u;
  const b = (await request.json().catch(() => null)) as { casoId?: unknown; opcionId?: unknown } | null;
  const casoId = Number(b?.casoId);
  const opcionId = Number(b?.opcionId);
  if (!Number.isInteger(casoId) || !Number.isInteger(opcionId)) return Response.json({ error: "casoId y opcionId son obligatorios" }, { status: 400 });
  try {
    return Response.json({ puntos: await registrarPractica(u.id, casoId, opcionId) });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "No se pudo guardar" }, { status: 400 });
  }
}
