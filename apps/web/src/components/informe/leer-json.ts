/** Lee la respuesta como JSON; si el servidor devolvió HTML (p. ej. una página de error), da un error legible. */
export async function leerJson<T>(res: Response): Promise<Partial<T> & { error?: string }> {
  const texto = await res.text();
  try {
    return JSON.parse(texto);
  } catch {
    return { error: `El servidor respondió ${res.status} sin datos. Revisa la consola de "npm run dev".` } as Partial<T> & { error?: string };
  }
}
