import { usuarioApi } from "@/lib/auth";
import { correoHabilitado, enviarCorreo, informeHtml } from "@/lib/correo";
import { destinatariosDe, obtenerInforme, registrarEnvio } from "@/lib/informes";
import { ROLES } from "@/lib/roles";

// POST /api/informes/:id/envio → lo manda a los enlaces de la entidad (o lo deja en cola si no hay buzón)
export async function POST(_: Request, ctx: RouteContext<"/api/informes/[id]/envio">) {
  const u = await usuarioApi(ROLES.secretaria);
  if (u instanceof Response) return u;
  const id = Number((await ctx.params).id);
  const inf = Number.isInteger(id) ? await obtenerInforme(id) : null;
  if (!inf) return Response.json({ error: "Informe no encontrado" }, { status: 404 });
  const dest = await destinatariosDe(inf.entidad_id);
  if (!dest.length) return Response.json({ error: "La entidad no tiene enlaces con correo registrado" }, { status: 422 });
  try {
    if (correoHabilitado()) {
      await enviarCorreo(dest.map((d) => d.correo), inf.contenido.asunto, informeHtml(inf.entidad, inf.anio, inf.contenido, inf.simulado));
      await registrarEnvio(id, u.id, "enviado");
      return Response.json({ estado: "enviado", destinatarios: dest });
    }
    await registrarEnvio(id, u.id, "en_cola");
    return Response.json({ estado: "en_cola", destinatarios: dest });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "No se pudo enviar" }, { status: 502 });
  }
}
