import { usuarioApi } from "@/lib/auth";
import { proponerClasificacion } from "@/lib/academico/agente";
import { type NuevoCurso, crearCurso, publicarCurso } from "@/lib/academico/servidor";
import { ROLES } from "@/lib/roles";
import { responder } from "../errores";

// Equipo EHS (Secretaría): proponer clasificación con el agente, crear curso en validación, publicar.
export async function POST(request: Request) {
  const u = await usuarioApi(ROLES.secretaria);
  if (u instanceof Response) return u;
  const b = (await request.json()) as { accion: string; nombre?: string; descripcion?: string; curso?: NuevoCurso; id?: string };
  if (b.accion === "proponer") {
    if (!b.nombre || !b.descripcion) return Response.json({ error: "Faltan nombre y descripción" }, { status: 400 });
    return responder(() => proponerClasificacion(b.nombre!, b.descripcion!, u.id));
  }
  if (b.accion === "crear" && b.curso) return responder(() => crearCurso(b.curso!, u.id));
  if (b.accion === "publicar" && b.id) return responder(() => publicarCurso(b.id!, u.id));
  return Response.json({ error: "accion debe ser proponer, crear o publicar" }, { status: 400 });
}
