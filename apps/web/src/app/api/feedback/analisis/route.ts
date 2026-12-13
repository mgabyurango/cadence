import { usuarioApi } from "@/lib/auth";
import { analizarCurso, cursosConFeedback } from "@/lib/feedback";
import { ROLES } from "@/lib/roles";

// GET  /api/feedback/analisis?anio=2026   → cursos con comentarios y su último análisis
export async function GET(request: Request) {
  const u = await usuarioApi(ROLES.secretaria);
  if (u instanceof Response) return u;
  const anio = Number(new URL(request.url).searchParams.get("anio"));
  if (!Number.isInteger(anio)) return Response.json({ error: "Falta anio" }, { status: 400 });
  return Response.json(await cursosConFeedback(anio));
}

// POST /api/feedback/analisis  { cursoId, anio }  → la IA agrupa los comentarios en temas y acciones
export async function POST(request: Request) {
  const u = await usuarioApi(ROLES.secretaria);
  if (u instanceof Response) return u;
  const body = (await request.json().catch(() => null)) as { cursoId?: unknown; anio?: unknown } | null;
  const cursoId = Number(body?.cursoId);
  const anio = Number(body?.anio);
  if (!Number.isInteger(cursoId) || !Number.isInteger(anio)) return Response.json({ error: "Faltan cursoId y anio" }, { status: 400 });
  try {
    return Response.json(await analizarCurso(cursoId, anio, u.id));
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "No se pudo analizar" }, { status: 502 });
  }
}
