import { usuarioApi } from "@/lib/auth";
import { aceptarRuta, certificarCultivando, progresoRuta } from "@/lib/academico/servidor";
import { ROLES } from "@/lib/roles";
import { responder } from "../errores";

export async function GET() {
  const u = await usuarioApi(ROLES.funcionario);
  if (u instanceof Response) return u;
  return responder(() => progresoRuta(u.id));
}

// POST { accion: "aceptar", eleccion?: {familia: cursoId} } | { accion: "certificar" }
export async function POST(request: Request) {
  const u = await usuarioApi(ROLES.funcionario);
  if (u instanceof Response) return u;
  const body = (await request.json()) as { accion: string; eleccion?: Record<string, string> };
  if (body.accion === "aceptar") return responder(() => aceptarRuta(u.id, body.eleccion));
  if (body.accion === "certificar") return responder(() => certificarCultivando(u.id));
  return Response.json({ error: "accion debe ser aceptar o certificar" }, { status: 400 });
}
