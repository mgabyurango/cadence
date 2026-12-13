// Motor académico de Cuidadores de la Confianza (especificación v2, docs/academico/).
// Lógica pura y determinista: sin base de datos, sin red y sin LLM. La misma entrada da siempre la misma salida.
// Ningún modelo de IA decide puntajes, rutas ni certificaciones: todo sale de aquí.

// ---------- Taxonomía ----------
export type Categoria = "tecnica" | "socioemocional" | "estrategica";
export type FamiliaId = string; // "TEC-01" … "EST-07"

export function categoriaDe(familia: FamiliaId): Categoria {
  if (familia.startsWith("TEC")) return "tecnica";
  if (familia.startsWith("SOC")) return "socioemocional";
  if (familia.startsWith("EST")) return "estrategica";
  throw new Error(`Familia desconocida: ${familia}`);
}

/** Configuración de reglas. Los valores por defecto son los de la especificación v2 (propuesta, no oficial). */
export const REGLAS = {
  version: "reglas-v2.0",
  pesos: { K: 0.5, R: 0.25, C: 0.25 },
  prioridad: { B: 0.7, L: 0.2, I: 0.1 },
  pertinencia: { directa: 100, indirecta: 60, transversal: 30 },
  pesoPrincipal: 0.7, // Pcurso = .70 Pprincipal + .30 promedio Psecundarias
  ciudadano: { minimoRegistros: 5 },
  discrepancia: 30,
  motivacion: { minimoValidas: 4, dos: 40, una: 70 },
  metaUA: 12,
  maxIntereses: 5,
} as const;

// ---------- Banco del diagnóstico (forma del JSON) ----------
export type OpcionQ = { id: string; text: string; points: number; uncertain?: boolean };
export type PreguntaQ = { id: string; family: FamiliaId; text: string; options: OpcionQ[]; reflection: { id: string; text: string }; source: string };
export type Banco = {
  version: string;
  families: Record<FamiliaId, string>;
  questions: PreguntaQ[];
  role_mapping: Record<string, FamiliaId[]>;
};

// ---------- Respuestas ----------
export type Ciudadano = { average: number; n: number; min?: number; max?: number };
export type Respuestas = {
  q: Record<string, string>; // "Q01" -> "A" | "B" | "C" | "D" | "U"
  r: Record<string, number | null>; // "R01" -> 0..4, null = No aplica
  m: (number | null)[]; // 5 ítems 0..4, null = prefiere no responder
  intereses: FamiliaId[]; // D01: hasta 5 familias, [] = prefiero recomendaciones
  rol: string | null; // clave de role_mapping, o null si no hay mapeo
  ciudadano?: Record<FamiliaId, Ciudadano>;
  pertinenciaExtra?: Record<FamiliaId, number>; // tablas validadas adicionales (60 indirecta, 100 directa)
};

export type Nivel = "alta" | "media" | "baja" | "mantenimiento" | "sin_evidencia";

export type ResultadoFamilia = {
  familia: FamiliaId;
  K: number | null;
  R: number | null;
  C: number | null;
  S: number | null;
  incierta: boolean; // eligió "No estoy seguro"
  nivel: Nivel;
  discrepancia: boolean; // |K-R| >= 30 (sin etiquetas personales)
  fuentes: ("situacional" | "autorreflexion" | "ciudadania")[];
};

export function nivelDe(S: number | null): Nivel {
  if (S === null) return "sin_evidencia";
  if (S < 50) return "alta";
  if (S < 75) return "media";
  if (S < 90) return "baja";
  return "mantenimiento";
}

/** Valida que las respuestas estén completas. Devuelve la lista de problemas (vacía = válidas). */
export function validarRespuestas(banco: Banco, resp: Respuestas): string[] {
  const errores: string[] = [];
  for (const q of banco.questions) {
    const a = resp.q[q.id];
    if (a === undefined) errores.push(`${q.id}: falta responder (puede elegir "No estoy seguro")`);
    else if (!q.options.some((o) => o.id === a)) errores.push(`${q.id}: opción ${a} no existe`);
    const r = resp.r[q.reflection.id];
    if (r === undefined) errores.push(`${q.reflection.id}: falta responder (puede elegir "No aplica")`);
    else if (r !== null && !(Number.isInteger(r) && r >= 0 && r <= 4)) errores.push(`${q.reflection.id}: valor fuera de 0–4`);
  }
  if (resp.intereses.length > REGLAS.maxIntereses) errores.push(`D01: máximo ${REGLAS.maxIntereses} familias`);
  for (const f of resp.intereses) if (!(f in banco.families)) errores.push(`D01: familia ${f} no existe`);
  for (const v of resp.m) if (v !== null && !(Number.isInteger(v) && v >= 0 && v <= 4)) errores.push("M: valor fuera de 0–4");
  if (resp.rol !== null && !(resp.rol in banco.role_mapping)) errores.push(`A02: rol ${resp.rol} sin mapeo`);
  return errores;
}

/** C desde la calificación ciudadana: solo con n >= 5; escala 1–5 salvo que se den min y max reales. */
export function puntajeCiudadano(c: Ciudadano | undefined): number | null {
  if (!c || c.n < REGLAS.ciudadano.minimoRegistros) return null;
  const min = c.min ?? 1;
  const max = c.max ?? 5;
  return ((c.average - min) / (max - min)) * 100;
}

export function puntuar(banco: Banco, resp: Respuestas): ResultadoFamilia[] {
  return banco.questions.map((q) => {
    const elegida = q.options.find((o) => o.id === resp.q[q.id]);
    if (!elegida) throw new Error(`${q.id} sin respuesta válida`);
    const maxQ = Math.max(...q.options.map((o) => o.points));
    const K = (elegida.points / maxQ) * 100;
    const rr = resp.r[q.reflection.id];
    const R = rr === null || rr === undefined ? null : (rr / 4) * 100;
    const C = puntajeCiudadano(resp.ciudadano?.[q.family]);
    const partes: [number, number][] = [[REGLAS.pesos.K, K]];
    if (R !== null) partes.push([REGLAS.pesos.R, R]);
    if (C !== null) partes.push([REGLAS.pesos.C, C]);
    const suma = partes.reduce((s, [w]) => s + w, 0);
    const S = suma === 0 ? null : partes.reduce((s, [w, x]) => s + w * x, 0) / suma;
    const fuentes: ResultadoFamilia["fuentes"] = ["situacional"];
    if (R !== null) fuentes.push("autorreflexion");
    if (C !== null) fuentes.push("ciudadania");
    return {
      familia: q.family,
      K,
      R,
      C,
      S,
      incierta: !!elegida.uncertain,
      nivel: nivelDe(S),
      discrepancia: R !== null && Math.abs(K - R) >= REGLAS.discrepancia,
      fuentes,
    };
  });
}

// ---------- Prioridades ----------
export type Prioridad = { familia: FamiliaId; P: number; B: number; L: number; I: number; S: number | null; sinEvidencia: boolean };

export function pertinencia(banco: Banco, familia: FamiliaId, rol: string | null, extra?: Record<FamiliaId, number>): number {
  const { directa, transversal } = REGLAS.pertinencia;
  const deRol = rol && banco.role_mapping[rol]?.includes(familia) ? directa : transversal;
  return Math.max(deRol, extra?.[familia] ?? 0); // máximo de coincidencias, nunca suma
}

export function prioridades(banco: Banco, resultados: ResultadoFamilia[], resp: Respuestas): Prioridad[] {
  const w = REGLAS.prioridad;
  return resultados.map((r) => {
    const B = r.S === null ? 0 : 100 - r.S; // sin evidencia: B=0 solo para ordenar, sin inferir déficit
    const L = pertinencia(banco, r.familia, resp.rol, resp.pertinenciaExtra);
    const I = resp.intereses.includes(r.familia) ? 100 : 0;
    return { familia: r.familia, P: w.B * B + w.L * L + w.I * I, B, L, I, S: r.S, sinEvidencia: r.S === null };
  });
}

/** Orden de familias: P desc, L desc, ID asc. */
export function ordenarFamilias(ps: Prioridad[]): Prioridad[] {
  return [...ps].sort((a, b) => cmpNum(b.P, a.P) || cmpNum(b.L, a.L) || a.familia.localeCompare(b.familia));
}

// ---------- Motivación ----------
export function motivacion(m: (number | null)[]): number | null {
  const validas = m.filter((v): v is number => v !== null && v !== undefined);
  if (validas.length < REGLAS.motivacion.minimoValidas) return null;
  return (validas.reduce((s, v) => s + v, 0) / validas.length / 4) * 100;
}

/** Experiencias inspiradoras requeridas: M<40 → 2 (una Voz Experta y una Historia); 40≤M<70 → 1; ≥70 o null → 0. */
export function inspiracionRequerida(M: number | null): 0 | 1 | 2 {
  if (M === null) return 0;
  if (M < REGLAS.motivacion.dos) return 2;
  if (M < REGLAS.motivacion.una) return 1;
  return 0;
}

// ---------- Catálogo y ruta ----------
export type Formato = "gamificada" | "taller" | "voz_experta" | "historia" | "microcurso" | "curso_profundo" | "laboratorio" | "discusion" | string;
export type Actividad = {
  id: string;
  familia: FamiliaId | null;
  secundarias?: FamiliaId[];
  nombre?: string;
  ua: number;
  formato: Formato;
  disponible: boolean;
  publicada?: boolean; // por defecto true
  inspiracion?: boolean;
  fecha?: string | null; // próxima disponibilidad (ISO); null = autogestionada / sin fecha
};

export type Alternativa = { id: string; ua: number; Pcurso: number; fecha: string | null };
export type Objetivo = {
  familia: FamiliaId;
  P: number;
  L: number;
  tipo: "fortalecimiento" | "profundizacion" | "sin_evidencia";
  alternativas: Alternativa[];
  sugerida: string;
};
export type EstadoRuta = "completa" | "incompleta" | "pendiente_oferta";
export type Ruta = {
  version: string;
  meta: number;
  estado: EstadoRuta;
  uaTotal: number;
  motivacion: number | null;
  inspiracionRequerida: 0 | 1 | 2;
  experiencias: { id: string; formato: string; ua: number }[];
  objetivos: Objetivo[];
  seleccion: string[]; // combinación sugerida: experiencias primero, luego objetivos en orden
  vacios: FamiliaId[]; // familias prioritarias sin oferta elegible
  alertas: string[];
};

export type EntradaRuta = {
  prioridades: Prioridad[];
  resultados: ResultadoFamilia[];
  motivacion: number | null;
  catalogo: Actividad[];
  excluidas?: Iterable<string>; // aprobadas antes o consumidas por diplomas anteriores
};

const EPS = 1e-9;
function cmpNum(a: number, b: number): number {
  return Math.abs(a - b) < EPS ? 0 : a < b ? -1 : 1;
}
const diaDe = (f: string | null | undefined) => (f ? Date.parse(f) / 864e5 : 0);

function elegible(a: Actividad, excluidas: Set<string>): boolean {
  return a.disponible && a.publicada !== false && a.ua > 0 && !excluidas.has(a.id);
}

export function pCurso(a: Actividad, P: Map<FamiliaId, number>): number | null {
  if (!a.familia) return null;
  const principal = P.get(a.familia) ?? 0;
  const sec = (a.secundarias ?? []).filter((f) => P.has(f));
  if (sec.length === 0) return principal;
  const prom = sec.reduce((s, f) => s + (P.get(f) ?? 0), 0) / sec.length;
  return REGLAS.pesoPrincipal * principal + (1 - REGLAS.pesoPrincipal) * prom;
}

function ordenAlternativas(a: Alternativa, b: Alternativa): number {
  return cmpNum(b.Pcurso, a.Pcurso) || cmpNum(diaDe(a.fecha), diaDe(b.fecha)) || a.id.localeCompare(b.id);
}

type Parcial = { total: number; sumP: number; sumL: number; sumDia: number; ids: string[] };
function mejorParcial(a: Parcial, b: Parcial): Parcial {
  const c = cmpNum(a.sumP, b.sumP) || cmpNum(a.sumL, b.sumL) || -cmpNum(a.sumDia, b.sumDia);
  if (c !== 0) return c > 0 ? a : b;
  for (let i = 0; i < a.ids.length; i++) {
    const d = a.ids[i].localeCompare(b.ids[i]);
    if (d !== 0) return d < 0 ? a : b;
  }
  return a;
}

/**
 * Mejor combinación de una alternativa por objetivo (programación dinámica por UA acumuladas).
 * Preferencia: exactamente la meta; si no existe, el menor excedente ≥ meta. Empates: mayor suma de Pcurso,
 * mayor pertinencia, disponibilidad más próxima, IDs en orden lexicográfico.
 * Devuelve null si ninguna combinación alcanza la meta.
 */
export function mejorCombinacion(objetivos: Pick<Objetivo, "L" | "alternativas">[], base: number, meta: number): { ids: string[]; total: number } | null {
  let estados = new Map<number, Parcial>([[base, { total: base, sumP: 0, sumL: 0, sumDia: 0, ids: [] }]]);
  for (const o of objetivos) {
    const sig = new Map<number, Parcial>();
    for (const p of estados.values()) {
      for (const alt of o.alternativas) {
        const n: Parcial = { total: p.total + alt.ua, sumP: p.sumP + alt.Pcurso, sumL: p.sumL + o.L, sumDia: p.sumDia + diaDe(alt.fecha), ids: [...p.ids, alt.id] };
        const prev = sig.get(n.total);
        sig.set(n.total, prev ? mejorParcial(prev, n) : n);
      }
    }
    estados = sig;
  }
  const alcanzan = [...estados.values()].filter((p) => p.total >= meta);
  if (alcanzan.length === 0) return null;
  const minTotal = Math.min(...alcanzan.map((p) => p.total));
  const p = estados.get(minTotal)!;
  return { ids: p.ids, total: p.total };
}

export function generarRuta(e: EntradaRuta): Ruta {
  const meta = REGLAS.metaUA;
  const excluidas = new Set(e.excluidas ?? []);
  const P = new Map(e.prioridades.map((p) => [p.familia, p.P]));
  const S = new Map(e.resultados.map((r) => [r.familia, r.S]));
  const elegibles = e.catalogo.filter((a) => elegible(a, excluidas));
  const alertas: string[] = [];
  let estado: EstadoRuta = "completa";

  // 1. Experiencias inspiradoras requeridas (sus UA cuentan dentro de las 12).
  const req = inspiracionRequerida(e.motivacion);
  const inspiradoras = elegibles
    .filter((a) => a.inspiracion)
    .sort((a, b) => {
      const pa = pCurso(a, P), pb = pCurso(b, P);
      return (pa === null ? 1 : 0) - (pb === null ? 1 : 0) || cmpNum(pb ?? 0, pa ?? 0) || cmpNum(diaDe(a.fecha), diaDe(b.fecha)) || a.id.localeCompare(b.id);
    });
  const experiencias: Actividad[] = [];
  if (req === 2) {
    for (const formato of ["voz_experta", "historia"]) {
      const x = inspiradoras.find((a) => a.formato === formato);
      if (x) experiencias.push(x);
      else {
        estado = "pendiente_oferta";
        alertas.push(`Falta oferta de formato ${formato} para experiencia inspiradora requerida`);
      }
    }
  } else if (req === 1) {
    const x = inspiradoras.find((a) => a.formato === "voz_experta" || a.formato === "historia");
    if (x) experiencias.push(x);
    else {
      estado = "pendiente_oferta";
      alertas.push("Falta oferta de experiencias inspiradoras (Voz Experta o Historia que Inspira)");
    }
  }
  const base = experiencias.reduce((s, a) => s + a.ua, 0);
  const usadas = new Set(experiencias.map((a) => a.id));

  // 2. Objetivos por familia, en orden de prioridad, hasta que alguna combinación llegue a la meta.
  const objetivos: Objetivo[] = [];
  const vacios: FamiliaId[] = [];
  let combinacion: { ids: string[]; total: number } | null = null;
  for (const pr of ordenarFamilias(e.prioridades)) {
    const alternativas = elegibles
      .filter((a) => !a.inspiracion && a.familia === pr.familia && !usadas.has(a.id))
      .map((a) => ({ id: a.id, ua: a.ua, Pcurso: pCurso(a, P) ?? 0, fecha: a.fecha ?? null }))
      .sort(ordenAlternativas);
    if (alternativas.length === 0) {
      vacios.push(pr.familia);
      continue;
    }
    const s = S.get(pr.familia) ?? null;
    objetivos.push({
      familia: pr.familia,
      P: pr.P,
      L: pr.L,
      tipo: s === null ? "sin_evidencia" : s >= 75 ? "profundizacion" : "fortalecimiento",
      alternativas,
      sugerida: alternativas[0].id,
    });
    combinacion = mejorCombinacion(objetivos, base, meta);
    if (combinacion) break;
  }

  if (!combinacion) {
    if (estado === "completa") estado = "incompleta";
    alertas.push("La oferta elegible no alcanza las 12 UA: ruta incompleta");
    combinacion = { ids: objetivos.map((o) => o.sugerida), total: base + objetivos.reduce((s, o) => s + o.alternativas[0].ua, 0) };
  } else {
    objetivos.forEach((o, i) => (o.sugerida = combinacion!.ids[i]));
  }
  if (vacios.length) alertas.push(`Familias prioritarias sin oferta: ${vacios.join(", ")}`);

  return {
    version: REGLAS.version,
    meta,
    estado,
    uaTotal: combinacion.total,
    motivacion: e.motivacion,
    inspiracionRequerida: req,
    experiencias: experiencias.map((a) => ({ id: a.id, formato: a.formato, ua: a.ua })),
    objetivos,
    seleccion: [...experiencias.map((a) => a.id), ...combinacion.ids],
    vacios,
    alertas,
  };
}

/** Diagnóstico completo de punta a punta: puntajes, prioridades, motivación y ruta. */
export function diagnosticar(banco: Banco, resp: Respuestas, catalogo: Actividad[], excluidas?: Iterable<string>) {
  const errores = validarRespuestas(banco, resp);
  if (errores.length) throw new Error(`Respuestas incompletas: ${errores.join("; ")}`);
  const resultados = puntuar(banco, resp);
  const prios = prioridades(banco, resultados, resp);
  const M = motivacion(resp.m);
  const ruta = generarRuta({ prioridades: prios, resultados, motivacion: M, catalogo, excluidas });
  return { resultados, prioridades: prios, motivacion: M, ruta };
}

// ---------- Selección del usuario y certificación ----------

/** ¿La combinación que eligió la persona cumple la ruta? Una alternativa válida por objetivo y ≥ 12 UA. */
export function validarSeleccion(ruta: Ruta, eleccion: Record<FamiliaId, string>): { ok: boolean; ua: number; problemas: string[] } {
  const problemas: string[] = [];
  let ua = ruta.experiencias.reduce((s, x) => s + x.ua, 0);
  const vistos = new Set<string>();
  for (const o of ruta.objetivos) {
    const id = eleccion[o.familia];
    const alt = o.alternativas.find((a) => a.id === id);
    if (!alt) problemas.push(`${o.familia}: elija una alternativa de la lista`);
    else if (vistos.has(alt.id)) problemas.push(`${alt.id} no puede satisfacer dos objetivos`);
    else {
      vistos.add(alt.id);
      ua += alt.ua;
    }
  }
  if (ua < ruta.meta) problemas.push(`Suma ${ua} UA; faltan ${ruta.meta - ua}. Agregue una actividad pertinente.`);
  return { ok: problemas.length === 0, ua, problemas };
}

export type EstadoCertificacion = { certificable: boolean; ua: number; usadas: string[]; faltan: string[] };

/**
 * Cultivando Confianza: certifica cuando todos los objetivos y experiencias requeridas están aprobados
 * con actividades no consumidas por diplomas anteriores, y suman ≥ 12 UA. Cada actividad cuenta una sola vez.
 */
export function estadoCertificacion(
  ruta: Pick<Ruta, "meta" | "objetivos" | "experiencias" | "inspiracionRequerida">,
  aprobadas: Iterable<string>,
  consumidas: Iterable<string>,
  catalogo: Actividad[],
): EstadoCertificacion {
  const consumidasSet = new Set(consumidas);
  const ok = new Set([...aprobadas].filter((id) => !consumidasSet.has(id)));
  const porId = new Map(catalogo.map((a) => [a.id, a]));
  const usadas: string[] = [];
  const faltan: string[] = [];
  for (const o of ruta.objetivos) {
    const hecha = o.alternativas.find((a) => ok.has(a.id) && !usadas.includes(a.id));
    if (hecha) usadas.push(hecha.id);
    else faltan.push(`Objetivo ${o.familia}`);
  }
  // Experiencias requeridas: el formato exigido, no necesariamente la misma actividad sugerida (sustitución equivalente).
  const formatos = ruta.inspiracionRequerida === 2 ? [["voz_experta"], ["historia"]] : ruta.inspiracionRequerida === 1 ? [["voz_experta", "historia"]] : [];
  for (const fs of formatos) {
    const hecha = [...ok].find((id) => !usadas.includes(id) && porId.get(id)?.inspiracion && fs.includes(porId.get(id)!.formato));
    if (hecha) usadas.push(hecha);
    else faltan.push(`Experiencia inspiradora (${fs.join(" o ")})`);
  }
  const ua = usadas.reduce((s, id) => s + (porId.get(id)?.ua ?? 0), 0);
  if (ua < ruta.meta) faltan.push(`${ruta.meta - ua} UA`);
  return { certificable: faltan.length === 0, ua, usadas, faltan };
}

// ---------- Fundamentos de la Confianza ----------
export type CursoFundamental = { id: string; nombre: string; categoria: Categoria; familias: FamiliaId[]; taller: boolean };

export const FUNDAMENTOS: CursoFundamental[] = [
  { id: "F-TEC-01", nombre: "Conoce tu Distrito", categoria: "tecnica", familias: ["TEC-01"], taller: false },
  { id: "F-TEC-02", nombre: "Bogotá al alcance de todos", categoria: "tecnica", familias: ["TEC-02", "TEC-05"], taller: false },
  { id: "F-TEC-03", nombre: "Orientar también es servir", categoria: "tecnica", familias: ["TEC-01", "TEC-02", "TEC-04"], taller: false },
  { id: "F-TEC-04", nombre: "Fundamentos del servicio público", categoria: "tecnica", familias: ["TEC-06", "TEC-02", "TEC-03"], taller: false },
  { id: "F-EST-01", nombre: "Cada ciudadano es diferente", categoria: "estrategica", familias: ["EST-01"], taller: false },
  { id: "F-EST-02", nombre: "Cada situación requiere una respuesta", categoria: "estrategica", familias: ["EST-02", "EST-03"], taller: false },
  { id: "F-EST-03", nombre: "Cada encuentro construye confianza", categoria: "estrategica", familias: ["EST-04", "EST-07", "EST-01", "EST-03"], taller: false },
  { id: "F-SOC-01", nombre: "Cuidarme para cuidar", categoria: "socioemocional", familias: ["SOC-01", "SOC-02", "SOC-03"], taller: true },
  { id: "F-SOC-02", nombre: "Conectar para cuidar", categoria: "socioemocional", familias: ["SOC-04", "SOC-05", "SOC-06"], taller: true },
];
export const APROBACION_DIGITAL = 0.8; // configurable
export const DURACION_TALLER_MIN = 90;

export type AvanceFundamentos = {
  aprobados: Iterable<string>; // cursos F-* aprobados (digitales ≥ 80 %, talleres con asistencia + rúbrica)
  // puntaje 0..1. Se aprueba solo con el 80 % (D-18, D-20): las opciones graves se señalan en la
  // retroalimentación y vuelven primero al repaso, pero no bloquean. erroresCriticos se guarda solo como dato.
  integradora?: { puntaje: number; erroresCriticos?: number } | null;
};

/** F-TEC-01 va primero; después el orden es libre. */
export function puedeIniciar(cursoId: string, aprobados: Iterable<string>): boolean {
  return cursoId === "F-TEC-01" || new Set(aprobados).has("F-TEC-01");
}

/** Los talleres F-SOC solo cuentan en sesión presencial de 90 minutos. Ninguna virtual los sustituye. */
export function sesionValidaParaFundamental(cursoId: string, modalidad: string, duracionMin: number): { ok: boolean; motivo?: string } {
  const c = FUNDAMENTOS.find((f) => f.id === cursoId);
  if (!c) return { ok: false, motivo: "No es un curso de Fundamentos" };
  if (!c.taller) return { ok: true };
  if (modalidad !== "presencial") return { ok: false, motivo: "Los talleres de Fundamentos son solo presenciales" };
  if (duracionMin < DURACION_TALLER_MIN) return { ok: false, motivo: `El taller dura ${DURACION_TALLER_MIN} minutos` };
  return { ok: true };
}

export function aprobadoDigital(puntaje: number): boolean {
  return puntaje >= APROBACION_DIGITAL - EPS;
}

export function estadoFundamentos(a: AvanceFundamentos): { completo: boolean; faltan: string[]; siguiente: string | null } {
  const ok = new Set(a.aprobados);
  const faltan = FUNDAMENTOS.filter((f) => !ok.has(f.id)).map((f) => f.id);
  const integradoraOk = !!a.integradora && aprobadoDigital(a.integradora.puntaje);
  if (!integradoraOk) faltan.push("Evaluación integradora");
  const siguiente = !ok.has("F-TEC-01") ? "F-TEC-01" : (faltan[0] ?? null);
  return { completo: faltan.length === 0, faltan, siguiente };
}

// ---------- Reconocimientos paralelos (no son condición de diploma) ----------
export const PUNTOS = {
  fundamental_digital: 50,
  taller_fundamental: 100,
  complementario_virtual: 50,
  complementario_presencial: 75,
  caso_independiente: 10, // por completar el caso, no por acertar (D-38); incluye el Caso de la Semana
  caso_comunitario_publicado: 100,
  learning_pal: 25, // máximo una por semana
  speaker_validado: 150,
  diploma_fundamental: 300,
} as const;

export const CONSTELACION: Record<Categoria, string> = { tecnica: "Orientador", socioemocional: "Conector", estrategica: "Resolutor" };

/** Estrellas por 5, 10, 15, 20 y 25 cursos complementarios distintos aprobados por categoría. El conteo sigue después de 25. */
export function constelaciones(aprobados: { id: string; familia: FamiliaId | null }[]): Record<Categoria, { nombre: string; cursos: number; estrellas: number }> {
  const conteo: Record<Categoria, Set<string>> = { tecnica: new Set(), socioemocional: new Set(), estrategica: new Set() };
  for (const a of aprobados) if (a.familia) conteo[categoriaDe(a.familia)].add(a.id);
  const out = {} as Record<Categoria, { nombre: string; cursos: number; estrellas: number }>;
  for (const c of Object.keys(conteo) as Categoria[]) {
    const n = conteo[c].size;
    out[c] = { nombre: CONSTELACION[c], cursos: n, estrellas: Math.min(5, Math.floor(n / 5)) };
  }
  return out;
}

// ---------- Planeación de talleres (supuestos no validados con histórico) ----------
export function capacidadTalleres(p: { semanas: number; cuposPorTaller: number; finalizacion: number; metaSesiones?: number }) {
  const teorica = p.semanas * p.cuposPorTaller; // mínimo de cupos de ambos talleres (uno de cada uno por semana)
  const talleres = p.semanas * 2;
  const miercoles = p.semanas;
  const sesiones = talleres + miercoles;
  return {
    capacidadTeorica: teorica,
    estimados: Math.floor(teorica * p.finalizacion),
    talleres,
    miercoles,
    sesiones,
    diferenciaMeta: (p.metaSesiones ?? 120) - sesiones,
  };
}
