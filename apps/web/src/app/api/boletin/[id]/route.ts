import { usuarioApi } from "@/lib/auth";
import { quitarDeBoletin } from "@/lib/boletin";
import { TIPOS, type TipoReconocimiento } from "@/lib/boletin-contenido";
import { ROLES } from "@/lib/roles";

// PATCH /api/boletin/:id  { quitar: { tipo, ref } } → saca un reconocimiento del borrador antes de enviar
export async function PATCH(request: Request, ctx: RouteContext<"/api/boletin/[id]">) {
  const u = await usuarioApi(ROLES.secretaria);
  if (u instanceof Response) return u;
  const id = Number((await ctx.params).id);
  const body = (await request.json().catch(() => null)) as { quitar?: { tipo?: unknown; ref?: unknown } } | null;
  const tipo = body?.quitar?.tipo;
  const ref = body?.quitar?.ref;
  if (!Number.isInteger(id) || !TIPOS.includes(tipo as TipoReconocimiento) || typeof ref !== "string") {
    return Response.json({ error: "Falta qué reconocimiento quitar" }, { status: 400 });
  }
  try {
    return Response.json(await quitarDeBoletin(id, tipo as TipoReconocimiento, ref));
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "No se pudo quitar" }, { status: 409 });
  }
}
