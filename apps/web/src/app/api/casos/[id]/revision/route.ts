import { revisarCaso } from "@/lib/casos";
import { usuarioApi } from "@/lib/auth";
import { ROLES } from "@/lib/roles";

/**
 * POST /api/casos/:id/revision
 * Body: { decision: "publicar" | "rechazar", motivo?: string, confirma_sin_datos_personales?: boolean }
 */
export async function POST(request: Request, { params }: RouteContext<"/api/casos/[id]/revision">) {
  const revisor = await usuarioApi(ROLES.secretaria);
  if (revisor instanceof Response) return revisor;

  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return Response.json({ error: "id inválido" }, { status: 400 });

  const body = (await request.json().catch(() => null)) as {
    decision?: string;
    motivo?: string;
    confirma_sin_datos_personales?: boolean;
  } | null;
  if (body?.decision !== "publicar" && body?.decision !== "rechazar") {
    return Response.json({ error: "decision debe ser publicar o rechazar" }, { status: 400 });
  }

  const r = await revisarCaso(id, body.decision, revisor.id, {
    motivo: body.motivo,
    confirmaSinDatosPersonales: body.confirma_sin_datos_personales === true,
  });
  if (!r.ok) return Response.json({ error: r.error }, { status: r.status });
  return Response.json(r);
}
