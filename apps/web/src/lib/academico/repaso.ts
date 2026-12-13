/**
 * Repaso espaciado por clave de actuación (especificación gamificada, D-31 a D-35 y D-48).
 * Lo que vuelve es la CLAVE dentro de un caso nuevo, nunca la misma pregunta.
 * Funciones puras: no tocan la base, para poder probarlas.
 */

/** Intervalos iniciales en días. Son una hipótesis del piloto (D-32): se ajustan con datos. */
export const INTERVALOS = [1, 3, 7, 14, 30] as const;
/** Máximo de repasos en la Práctica del día, para que no haya avalanchas (D-34). */
export const MAX_REPASOS_DIA = 6;

export type EstadoClave = "sin_explorar" | "en_aprendizaje" | "en_consolidacion" | "afianzada" | "requiere_refuerzo";

export const NOMBRE_ESTADO: Record<EstadoClave, string> = {
  sin_explorar: "Sin explorar",
  en_aprendizaje: "En aprendizaje",
  en_consolidacion: "En consolidación",
  afianzada: "Clave afianzada",
  requiere_refuerzo: "Requiere refuerzo",
};

export type Repaso = {
  estado: Exclude<EstadoClave, "sin_explorar">;
  intervaloIdx: number; // 0..4 → INTERVALOS
  proximo: string; // YYYY-MM-DD
  prioridad: boolean; // eligió una opción grave: vuelve de primera
  ultimoPuntaje: number;
};

/** Suma días a una fecha YYYY-MM-DD sin depender de la zona horaria. */
export function sumarDias(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/**
 * Nuevo estado de una clave después de responder un caso.
 * - En una LECCIÓN: la clave entra al repaso (vuelve mañana) pero no sube de estado; equivocarse no cuenta (D-08).
 * - En un REPASO: 3 sube de intervalo, 2 se queda, 0 o 1 vuelve a 1 día; una opción grave vuelve a 1 día y de primera.
 *   Queda afianzada con 3 en el repaso de 14 días y otra vez en el de 30. Si estaba afianzada y falla, requiere refuerzo.
 *   Nunca quita nada aprobado: solo cambia cuándo vuelve la clave (D-35).
 */
export function actualizarRepaso(previo: Repaso | null, puntaje: number, esGrave: boolean, contexto: "leccion" | "repaso", hoy: string): Repaso {
  if (!previo) {
    return { estado: "en_aprendizaje", intervaloIdx: 0, proximo: sumarDias(hoy, INTERVALOS[0]), prioridad: esGrave, ultimoPuntaje: puntaje };
  }
  if (contexto === "leccion") {
    // Ya estaba en repaso: la lección no cambia su intervalo; si eligió una opción grave, vuelve mañana y de primera.
    const manana = sumarDias(hoy, INTERVALOS[0]);
    return { ...previo, proximo: esGrave && manana < previo.proximo ? manana : previo.proximo, prioridad: previo.prioridad || esGrave, ultimoPuntaje: puntaje };
  }
  if (esGrave || puntaje <= 1) {
    return {
      estado: previo.estado === "afianzada" || previo.estado === "requiere_refuerzo" ? "requiere_refuerzo" : "en_aprendizaje",
      intervaloIdx: 0,
      proximo: sumarDias(hoy, INTERVALOS[0]),
      prioridad: esGrave,
      ultimoPuntaje: puntaje,
    };
  }
  if (puntaje === 2) {
    return { ...previo, proximo: sumarDias(hoy, INTERVALOS[previo.intervaloIdx]), prioridad: false, ultimoPuntaje: puntaje };
  }
  // puntaje 3
  const ultimo = INTERVALOS.length - 1;
  if (previo.intervaloIdx === ultimo) {
    return { estado: "afianzada", intervaloIdx: ultimo, proximo: sumarDias(hoy, INTERVALOS[ultimo]), prioridad: false, ultimoPuntaje: 3 };
  }
  const idx = previo.intervaloIdx + 1;
  return { estado: "en_consolidacion", intervaloIdx: idx, proximo: sumarDias(hoy, INTERVALOS[idx]), prioridad: false, ultimoPuntaje: 3 };
}

/** Orden de la fila de repaso del día: primero las graves, luego las más atrasadas. Máximo 6 (D-34). */
export function filaDelDia<T extends { proximo: string; prioridad: boolean }>(pendientes: T[], hoy: string, max = MAX_REPASOS_DIA): T[] {
  return pendientes
    .filter((p) => p.proximo <= hoy)
    .sort((a, b) => Number(b.prioridad) - Number(a.prioridad) || a.proximo.localeCompare(b.proximo))
    .slice(0, max);
}
