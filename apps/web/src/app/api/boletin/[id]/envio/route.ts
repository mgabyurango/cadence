import { usuarioApi } from "@/lib/auth";
import { enviarBoletin } from "@/lib/boletin";
import { ROLES } from "@/lib/roles";

// POST /api/boletin/:id/envio → correo a los enlaces de todas las entidades (o en cola sin buzón) y canal de WhatsApp en cola
export async function POST(_: Request, ctx: RouteContext<"/api/boletin/[id]/envio">) {
  const u = await usuarioApi(ROLES.secretaria);
  if (u instanceof Response) return u;
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id)) return Response.json({ error: "Boletín no encontrado" }, { status: 404 });
  try {
    return Response.json(await enviarBoletin(id, u.id, process.env.APP_URL ?? "http://localhost:3000"));
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "No se pudo enviar" }, { status: 502 });
  }
}
