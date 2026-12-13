import { listarCasos } from "@/lib/casos";

const ESTADOS = ["borrador", "en_revision", "publicado", "rechazado"];

// GET /api/casos?estado=en_revision
export async function GET(request: Request) {
  const estado = new URL(request.url).searchParams.get("estado") ?? "en_revision";
  if (!ESTADOS.includes(estado)) return Response.json({ error: `estado debe ser uno de ${ESTADOS.join(", ")}` }, { status: 400 });
  return Response.json(await listarCasos(estado));
}
