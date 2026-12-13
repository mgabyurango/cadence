export const AI_URL = process.env.AI_SERVICE_URL ?? "http://localhost:8000";

/** POST al ai-service con errores legibles (sin conexión, tiempo agotado, servicio sin reiniciar, error del modelo). */
export async function postIA<T>(ruta: string, cuerpo: unknown, { url = AI_URL, timeoutMs = 180_000 } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${url}${ruta}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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
