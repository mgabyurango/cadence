// Banco del diagnóstico v2 y catálogo sintético, leídos del JSON de la especificación (docs/academico/).
// Los textos son operativos, no preguntas oficiales: deben validarse con el equipo EHS y un piloto.
import fuente from "./diagnostico_confianza_v2.json";
import type { Actividad, Banco, FamiliaId, Respuestas } from "./motor";

export const ESPEC = fuente;
export const BANCO: Banco = {
  version: fuente.version,
  families: fuente.families,
  questions: fuente.questions,
  role_mapping: fuente.role_mapping,
};
export const FAMILIAS = Object.entries(fuente.families).map(([id, nombre]) => ({ id: id as FamiliaId, nombre }));
export const OPCIONES_REFLEXION = fuente.reflection_options;
export const PREGUNTAS_MOTIVACION = fuente.motivation_questions;
export const OPCIONES_MOTIVACION = fuente.motivation_options;

/** Catálogo sintético de prueba: 38 cursos (2 por familia, 2 UA) y 2 experiencias inspiradoras de 1 UA. */
export const CATALOGO_SINTETICO: Actividad[] = fuente.fixture_catalog.map((c) => ({
  id: c.id,
  familia: c.family,
  nombre: c.name,
  ua: c.ua,
  formato: c.format,
  disponible: c.available,
  inspiracion: "inspiration" in c ? !!c.inspiration : false,
}));

// ---------- Bloque A (contexto, sin puntos) ----------
export const ROLES_A02 = [
  { id: "orientador", texto: "Orientador/a", mapeo: "orientador" },
  { id: "atencion_directa", texto: "Atención directa", mapeo: null }, // sin mapeo validado: todas las familias quedan transversales (30)
  { id: "gestor_territorial", texto: "Gestor/a territorial", mapeo: "territorial" },
  { id: "operador_telefonico", texto: "Operador/a telefónico", mapeo: "telefonico" },
  { id: "agente_digital", texto: "Agente digital", mapeo: "digital" },
  { id: "lider", texto: "Líder", mapeo: "lider" },
  { id: "otro", texto: "Otro", mapeo: null },
] as const;
export const CANALES_A03 = ["Punto fijo", "Territorio", "Teléfono", "Chat", "Correo / formularios", "Redes", "Otro"];
export const FRECUENCIA_A04 = ["Diariamente", "Varias veces por semana", "Ocasionalmente", "No actualmente"];
export const FUNCIONES_A05 = ["Orientación", "Trámites", "Peticiones", "Conflictos", "Atención diferencial", "Coordinación", "Territorio", "Diseño / mejoramiento", "Otras"];
export const MODALIDADES_D02 = [
  { id: "gamificada", texto: "Gamificada" },
  { id: "presencial", texto: "Presencial" },
  { id: "virtual_sincronica", texto: "Virtual sincrónica" },
  { id: "sin_preferencia", texto: "Sin preferencia" },
];

export function rolMapeado(a02: string | null | undefined): string | null {
  return ROLES_A02.find((r) => r.id === a02)?.mapeo ?? null;
}

// ---------- Perfiles ficticios (fixtures) ----------
export type Fixture = (typeof fuente.fixtures)[number];
export const FIXTURES: Fixture[] = fuente.fixtures;

export function respuestasDeFixture(f: Fixture): Respuestas {
  return {
    q: f.answers,
    r: f.reflection as Record<string, number | null>,
    m: f.motivation,
    intereses: f.interests,
    rol: f.role,
    ciudadano: f.citizen as Respuestas["ciudadano"],
  };
}
