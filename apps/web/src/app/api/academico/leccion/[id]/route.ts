import { usuarioApi } from "@/lib/auth";
import { avanzar, registrarDecision } from "@/lib/academico/leccion";
import { ROLES } from "@/lib/roles";
import { responder } from "../../errores";

type Cuerpo = { orden?: number; opcionId?: number };

// Guarda el avance de la persona en una lección: con opcionId registra una decisión
// (y devuelve la retroalimentación); sin opcionId avanza un paso que no es decisión.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await usuarioApi(ROLES.funcionario);
  if (u instanceof Response) return u;
  const { id } = await params;
  const b = (await request.json()) as Cuerpo;
  if (!Number.isInteger(b.orden)) return Response.json({ error: "Falta el paso" }, { status: 400 });
  if (b.opcionId !== undefined) {
    if (!Number.isInteger(b.opcionId)) return Response.json({ error: "Opción inválida" }, { status: 400 });
    return responder(() => registrarDecision(u.id, id, b.orden!, b.opcionId!));
  }
  return responder(() => avanzar(u.id, id, b.orden!));
}
