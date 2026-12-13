import { AI_URL } from "@/lib/ai";
import { guardarCasoDeLucero, registrarActividad } from "@/lib/casos";
import { type TurnoLucero, validarMensajes } from "@/lib/lucero";
import { usuarioApi } from "@/lib/auth";
import { ROLES } from "@/lib/roles";

/**
 * Un turno de la conversación con Lucero.
 * Body: { mensajes: [{ rol: "servidor" | "lucero", texto }] }  (el último debe ser del servidor)
 * Respuesta: TurnoLucero. Cuando listo = true, el caso ya quedó guardado en revisión y trae caso_id.
 */
export async function POST(request: Request) {
  const persona = await usuarioApi(ROLES.funcionario);
  if (persona instanceof Response) return persona;

  const body = (await request.json().catch(() => null)) as { mensajes?: unknown } | null;
  const error = validarMensajes(body?.mensajes);
  if (error) return Response.json({ error }, { status: 400 });

  const res = await fetch(`${AI_URL}/lucero/caso`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ mensajes: body!.mensajes, entidad: persona.entidad, canal: persona.canal }),
  }).catch(() => null);
  if (!res) return Response.json({ error: "Lucero no está disponible (ai-service apagado)" }, { status: 503 });
  if (!res.ok) {
    const detalle = await res.json().catch(() => ({}));
    return Response.json({ error: detalle.detail ?? "Lucero no pudo responder" }, { status: res.status });
  }

  const turno = (await res.json()) as TurnoLucero;
  await registrarActividad(persona.id, "lucero_chat");
  if (turno.listo && turno.caso) {
    turno.caso_id = await guardarCasoDeLucero(persona.id, turno.caso);
  }
  return Response.json(turno);
}
