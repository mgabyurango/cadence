import { usuarioApi } from "@/lib/auth";
import { listarCasos } from "@/lib/casos";
import { ROLES } from "@/lib/roles";

const ESTADOS = ["borrador", "en_revision", "publicado", "rechazado"];

// GET /api/casos?estado=en_revision
export async function GET(request: Request) {
  const u = await usuarioApi(ROLES.secretaria);
  if (u instanceof Response) return u;
  const estado = new URL(request.url).searchParams.get("estado") ?? "en_revision";
  if (!ESTADOS.includes(estado)) return Response.json({ error: `estado debe ser uno de ${ESTADOS.join(", ")}` }, { status: 400 });
  return Response.json(await listarCasos(estado));
}
