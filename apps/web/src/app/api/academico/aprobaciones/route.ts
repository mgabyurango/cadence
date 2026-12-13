import { usuarioApi } from "@/lib/auth";
import { aprobarActividad, registrarIntegradora } from "@/lib/academico/servidor";
import { ROLES } from "@/lib/roles";
import { responder } from "../errores";

type Cuerpo = {
  personaId?: string;
  cursoId?: string;
  puntaje?: number | null;
  modalidad?: string;
  fuente?: "evaluacion" | "rubrica" | "asistencia_rubrica" | "manual_ehs" | "simulado";
  integradora?: { puntaje: number; erroresCriticos: number };
};

// Registra aprobaciones. El equipo EHS (Secretaría) registra para cualquier persona con su fuente real.
// Un funcionario solo puede registrar para sí mismo con fuente 'simulado' (modo demo del hackathon, queda marcado).
export async function POST(request: Request) {
  const u = await usuarioApi([...ROLES.funcionario, ...ROLES.secretaria]);
  if (u instanceof Response) return u;
  const b = (await request.json()) as Cuerpo;
  const esEhs = ROLES.secretaria.includes(u.rol);
  const personaId = esEhs && b.personaId ? b.personaId : u.id;
  const fuente = esEhs ? (b.fuente ?? "manual_ehs") : "simulado";
  if (b.integradora) return responder(() => registrarIntegradora(personaId, b.integradora!.puntaje, b.integradora!.erroresCriticos, fuente));
  if (!b.cursoId) return Response.json({ error: "Falta cursoId" }, { status: 400 });
  return responder(() => aprobarActividad(personaId, b.cursoId!, { fuente, puntaje: b.puntaje ?? null, modalidad: b.modalidad }));
}
