import { ErrorAcademico } from "@/lib/academico/servidor";

/** Convierte errores de reglas en respuestas JSON claras; lo demás es 500. */
export async function responder(fn: () => Promise<unknown>): Promise<Response> {
  try {
    return Response.json(await fn());
  } catch (e) {
    if (e instanceof ErrorAcademico) return Response.json({ error: e.message }, { status: e.status });
    console.error(e);
    return Response.json({ error: "Error inesperado. Intenta de nuevo." }, { status: 500 });
  }
}
