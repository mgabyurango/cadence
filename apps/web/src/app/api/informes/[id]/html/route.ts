import { usuarioApi } from "@/lib/auth";
import { informeHtml } from "@/lib/correo";
import { obtenerInforme } from "@/lib/informes";
import { ROLES } from "@/lib/roles";

// GET /api/informes/:id/html → versión de correo, para ver o descargar
export async function GET(request: Request, ctx: RouteContext<"/api/informes/[id]/html">) {
  const u = await usuarioApi(ROLES.entidad);
  if (u instanceof Response) return u;
  const id = Number((await ctx.params).id);
  const inf = Number.isInteger(id) ? await obtenerInforme(id) : null;
  if (!inf || (u.rol === "enlace_entidad" && u.entidadId !== inf.entidad_id)) return new Response("No encontrado", { status: 404 });
  const descargar = new URL(request.url).searchParams.has("descargar");
  return new Response(informeHtml(inf.entidad, inf.anio, inf.contenido, inf.simulado), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      ...(descargar ? { "Content-Disposition": `attachment; filename="informe-${inf.entidad_id}-${inf.anio}.html"` } : {}),
    },
  });
}
