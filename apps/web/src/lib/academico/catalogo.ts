// Reglas deterministas del catálogo EHS: cobertura por familia, posibles duplicados y requisitos para publicar.
// El agente de IA propone; estas reglas deciden qué se puede publicar.

export type CursoCatalogo = {
  id: string;
  nombre: string;
  programa: string;
  familia_id: string | null;
  estado: string;
  ua: number;
  inspiracion: boolean;
  objetivos?: string | null;
  criterio_aprobacion?: string | null;
  fuentes?: unknown[];
  justificacion_ua?: string | null;
  sintetico?: boolean;
};

export function normalizar(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const VACIAS = new Set(["para", "como", "desde", "entre", "sobre", "con", "del", "los", "las", "una", "por"]);
const palabras = (s: string) => new Set(normalizar(s).split(" ").filter((w) => w.length > 3 && !VACIAS.has(w)));

/** Coincidencia de palabras (Jaccard) entre dos nombres, de 0 a 1. */
export function similitud(a: string, b: string): number {
  const A = palabras(a), B = palabras(b);
  if (!A.size || !B.size) return 0;
  const inter = [...A].filter((w) => B.has(w)).length;
  return inter / (A.size + B.size - inter);
}

export function posiblesDuplicados(nombre: string, existentes: { id: string; nombre: string }[], umbral = 0.5) {
  return existentes
    .map((c) => ({ ...c, similitud: similitud(nombre, c.nombre) }))
    .filter((c) => c.similitud >= umbral)
    .sort((a, b) => b.similitud - a.similitud);
}

/** Oferta publicada de Cultivando por familia. Sin oferta = vacío; una sola opción = sin alternativa. */
export function cobertura(familias: { id: string; nombre: string }[], cursos: CursoCatalogo[]) {
  return familias.map((f) => {
    const pub = cursos.filter((c) => c.programa === "cultivando" && c.familia_id === f.id && c.estado === "publicado" && c.ua > 0);
    return {
      ...f,
      publicados: pub.length,
      reales: pub.filter((c) => !c.sintetico).length,
      estado: pub.length === 0 ? ("vacio" as const) : pub.length === 1 ? ("sin_alternativa" as const) : ("cubierta" as const),
    };
  });
}

/** Lo que le falta a un curso para publicarse. No se publica sin validación humana, objetivos, evaluación y fuentes. */
export function faltantesParaPublicar(c: CursoCatalogo): string[] {
  const f: string[] = [];
  if (!c.objetivos?.trim()) f.push("objetivos observables");
  if (!c.criterio_aprobacion?.trim()) f.push("criterio de aprobación");
  if (!c.fuentes || c.fuentes.length === 0) f.push("fuentes con ubicación");
  if (!c.familia_id && !c.inspiracion) f.push("familia principal");
  if (c.programa !== "fundamentos" && c.ua <= 0) f.push("UA mayor que 0");
  if (c.programa !== "fundamentos" && c.ua > 0 && !c.justificacion_ua?.trim()) f.push("justificación de las UA");
  return f;
}
