import { usuarioApi } from "@/lib/auth";
import { type EnvioDiagnostico, borrador, enviarDiagnostico, guardarBorrador } from "@/lib/academico/servidor";
import { ROLES } from "@/lib/roles";
import { responder } from "../errores";

// GET: avance guardado. PUT: guarda avance (se puede volver después). POST: envía y calcula la ruta.
export async function GET() {
  const u = await usuarioApi(ROLES.funcionario);
  if (u instanceof Response) return u;
  return responder(() => borrador(u.id));
}

export async function PUT(request: Request) {
  const u = await usuarioApi(ROLES.funcionario);
  if (u instanceof Response) return u;
  const body = (await request.json()) as Partial<EnvioDiagnostico>;
  return responder(async () => {
    await guardarBorrador(u.id, body);
    return { ok: true };
  });
}

export async function POST(request: Request) {
  const u = await usuarioApi(ROLES.funcionario);
  if (u instanceof Response) return u;
  const body = (await request.json()) as EnvioDiagnostico;
  return responder(async () => {
    const r = await enviarDiagnostico(u.id, body);
    return { rutaId: r.rutaId, estado: r.ruta.estado, ua: r.ruta.uaTotal };
  });
}
