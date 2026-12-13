// Tipos de la conversación con Lucero. Reflejan services/ai/app/esquemas.py: si cambian allá, cambian aquí.

export type MensajeLucero = { rol: "servidor" | "lucero"; texto: string };

export type OpcionCaso = { texto: string; es_mejor: boolean; explicacion: string };

export type CasoGenerado = {
  titulo: string;
  canal: "presencial" | "telefonico" | "virtual" | "territorial";
  poblacion: string | null;
  eje: "tecnica" | "socioemocional" | "estrategica";
  habilidades: string[];
  situacion: string;
  opciones: OpcionCaso[];
  referencia_manual: string;
  datos_personales_detectados: boolean;
};

export type TurnoLucero = {
  listo: boolean;
  respuesta_a_servidor: string;
  caso: CasoGenerado | null;
  /** Lo agrega la web cuando guarda el caso en la base. */
  caso_id?: number;
};

export const MAX_MENSAJES = 12;
export const MAX_CARACTERES = 4000;

/** Valida el cuerpo que llega del navegador. Devuelve un mensaje de error o null. */
export function validarMensajes(m: unknown): string | null {
  if (!Array.isArray(m) || m.length === 0) return "mensajes debe ser una lista no vacía";
  if (m.length > MAX_MENSAJES) return `máximo ${MAX_MENSAJES} mensajes por conversación`;
  for (const x of m) {
    if (typeof x !== "object" || x === null) return "mensaje inválido";
    const { rol, texto } = x as Record<string, unknown>;
    if (rol !== "servidor" && rol !== "lucero") return "rol debe ser servidor o lucero";
    if (typeof texto !== "string" || !texto.trim()) return "texto vacío";
    if (texto.length > MAX_CARACTERES) return `cada mensaje admite máximo ${MAX_CARACTERES} caracteres`;
  }
  if ((m[m.length - 1] as MensajeLucero).rol !== "servidor") return "el último mensaje debe ser del servidor";
  return null;
}
