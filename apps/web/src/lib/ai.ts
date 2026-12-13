export const AI_URL = process.env.AI_SERVICE_URL ?? "http://localhost:8000";

/**
 * Cabeceras para el ai-service. Si hay AI_TOKEN (despliegue público, p. ej. Vercel), va en x-confia-token:
 * el ai-service rechaza las llamadas sin ella para que nadie más gaste la clave de Anthropic.
 */
export function cabecerasIA(): Record<string, string> {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (process.env.AI_TOKEN) h["x-confia-token"] = process.env.AI_TOKEN;
  return h;
}

/** POST al ai-service con errores legibles (sin conexión, tiempo agotado, servicio sin reiniciar, error del modelo). */
export async function postIA<T>(ruta: string, cuerpo: unknown, { url = AI_URL, timeoutMs = 180_000 } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${url}${ruta}`, {
      method: "POST",
      headers: cabecerasIA(),
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (e) {
    const tiempo = e instanceof Error && e.name === "TimeoutError";
    throw new Error(tiempo ? "La IA tardó demasiado. Intenta de nuevo." : `No hay conexión con el servicio de IA en ${url}. ¿Está corriendo?`);
  }
  if (res.status === 404) throw new Error(`El servicio de IA no tiene ${ruta}: reinícialo para que cargue el código nuevo.`);
  if (!res.ok) throw new Error(`El servicio de IA respondió ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (await res.json()) as T;
}
