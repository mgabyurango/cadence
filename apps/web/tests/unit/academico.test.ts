// Motor académico v2: los tres perfiles ficticios del JSON y las pruebas adicionales de la sección 8.
import { describe, expect, it } from "vitest";
import { BANCO, CATALOGO_SINTETICO, FIXTURES, respuestasDeFixture } from "@/lib/academico/datos";
import {
  type Actividad,
  type Respuestas,
  capacidadTalleres,
  constelaciones,
  diagnosticar,
  estadoCertificacion,
  estadoFundamentos,
  generarRuta,
  inspiracionRequerida,
  mejorCombinacion,
  motivacion,
  puedeIniciar,
  puntuar,
  prioridades,
  sesionValidaParaFundamental,
  validarRespuestas,
  validarSeleccion,
} from "@/lib/academico/motor";

const cerca = (a: number | null, b: number) => {
  expect(a).not.toBeNull();
  expect(Math.abs((a as number) - b)).toBeLessThanOrEqual(0.01);
};

/** Respuestas neutras: todas B en Q, 2 en R, motivación 3, sin intereses. Para construir casos. */
function base(over: Partial<Respuestas> = {}): Respuestas {
  return {
    q: Object.fromEntries(BANCO.questions.map((q) => [q.id, "B"])),
    r: Object.fromEntries(BANCO.questions.map((q) => [q.reflection.id, 2])),
    m: [3, 3, 3, 3, 3],
    intereses: [],
    rol: null,
    ...over,
  };
}

describe("banco del diagnóstico", () => {
  it("tiene 19 situaciones, 19 reflexiones y 5 de motivación (más A01–A05 y D01–D02 = 50)", () => {
    expect(BANCO.questions).toHaveLength(19);
    expect(new Set(BANCO.questions.map((q) => q.family)).size).toBe(19);
    expect(5 + 19 + 19 + 2 + 5).toBe(50);
  });
  it("cada situación tiene A–D y U (incertidumbre = 0 puntos)", () => {
    for (const q of BANCO.questions) {
      expect(q.options.map((o) => o.id).sort()).toEqual(["A", "B", "C", "D", "U"]);
      expect(q.options.find((o) => o.id === "U")).toMatchObject({ points: 0, uncertain: true });
      expect(Math.max(...q.options.map((o) => o.points))).toBe(3);
    }
  });
  it("valida respuestas incompletas", () => {
    const r = base();
    delete r.q.Q05;
    expect(validarRespuestas(BANCO, r).join()).toContain("Q05");
  });
});

describe.each(FIXTURES)("perfil ficticio $name", (f) => {
  const d = diagnosticar(BANCO, respuestasDeFixture(f), CATALOGO_SINTETICO);

  it("puntajes por familia", () => {
    for (const r of d.resultados) cerca(r.S, f.expected.scores[r.familia as keyof typeof f.expected.scores]);
  });
  it("prioridades", () => {
    for (const p of d.prioridades) cerca(p.P, f.expected.priorities[p.familia as keyof typeof f.expected.priorities]);
  });
  it("motivación y experiencias requeridas", () => {
    cerca(d.motivacion, f.expected.motivation);
    expect(d.ruta.inspiracionRequerida).toBe(f.expected.required_inspiration);
  });
  it("objetivos, ruta sugerida y 12 UA", () => {
    expect(d.ruta.objetivos.map((o) => o.familia)).toEqual(f.expected.objectives);
    expect(d.ruta.seleccion).toEqual(f.expected.route_example);
    expect(d.ruta.uaTotal).toBe(f.expected.ua);
    expect(d.ruta.estado).toBe("completa");
  });
  it("es reproducible", () => {
    expect(diagnosticar(BANCO, respuestasDeFixture(f), CATALOGO_SINTETICO)).toEqual(d);
  });
});

describe("puntuación", () => {
  it("NA en reflexión redistribuye pesos (S = K)", () => {
    const r = base({ r: { ...base().r, R01: null } });
    const tec01 = puntuar(BANCO, r).find((x) => x.familia === "TEC-01")!;
    expect(tec01.R).toBeNull();
    expect(tec01.S).toBe(tec01.K);
  });
  it("ciudadanía: n = 4 se excluye, n = 5 se incluye", () => {
    const con4 = puntuar(BANCO, base({ ciudadano: { "TEC-04": { average: 1, n: 4 } } })).find((x) => x.familia === "TEC-04")!;
    const con5 = puntuar(BANCO, base({ ciudadano: { "TEC-04": { average: 1, n: 5 } } })).find((x) => x.familia === "TEC-04")!;
    expect(con4.C).toBeNull();
    expect(con5.C).toBe(0);
    expect(con5.S).toBeLessThan(con4.S!);
  });
  it("incertidumbre vale 0 pero queda marcada aparte", () => {
    const r = puntuar(BANCO, base({ q: { ...base().q, Q01: "U" } })).find((x) => x.familia === "TEC-01")!;
    expect(r.K).toBe(0);
    expect(r.incierta).toBe(true);
  });
  it("discrepancia |K − R| ≥ 30", () => {
    const r = puntuar(BANCO, base({ q: { ...base().q, Q01: "A" }, r: { ...base().r, R01: 4 } })).find((x) => x.familia === "TEC-01")!;
    expect(r.discrepancia).toBe(true);
  });
});

describe("motivación", () => {
  it("M = 40 exige 1; M = 70 ninguna; M < 40 exige 2", () => {
    expect(inspiracionRequerida(40)).toBe(1);
    expect(inspiracionRequerida(70)).toBe(0);
    expect(inspiracionRequerida(39.99)).toBe(2);
  });
  it("con 3 respuestas válidas M = null y no exige experiencias", () => {
    expect(motivacion([4, 4, 4, null, null])).toBeNull();
    expect(inspiracionRequerida(null)).toBe(0);
  });
  it("M medio con cursos de 2 UA suma 13 si no hay combinación de 12", () => {
    const r = base({ m: [2, 2, 2, 2, 2] }); // M = 50 → 1 experiencia de 1 UA
    const d = diagnosticar(BANCO, r, CATALOGO_SINTETICO);
    expect(d.ruta.inspiracionRequerida).toBe(1);
    expect(d.ruta.uaTotal).toBe(13);
    expect(d.ruta.experiencias).toHaveLength(1);
  });
});

describe("ruta", () => {
  const datos = (r: Respuestas) => {
    const res = puntuar(BANCO, r);
    return { resultados: res, prioridades: prioridades(BANCO, res, r), motivacion: motivacion(r.m) };
  };

  it("prefiere exactamente 12 UA aunque 13 tenga más prioridad; empate por ID", () => {
    const alt = (id: string, ua: number, Pcurso: number) => ({ id, ua, Pcurso, fecha: null });
    const objetivos = [
      { L: 100, alternativas: [alt("A", 4, 90), alt("B", 3, 10)] },
      { L: 100, alternativas: [alt("C", 3, 90), alt("D", 2, 10)] },
      { L: 100, alternativas: [alt("E", 2, 50)] },
      { L: 100, alternativas: [alt("F", 2, 50)] },
      { L: 100, alternativas: [alt("G", 2, 50)] },
    ];
    // A+C = 13 (más prioridad), A+D = 12 y B+C = 12 (empate) → A+D por orden de ID
    expect(mejorCombinacion(objetivos, 0, 12)).toEqual({ ids: ["A", "D", "E", "F", "G"], total: 12 });
    // Sin combinación posible
    expect(mejorCombinacion(objetivos.slice(0, 2), 0, 12)).toBeNull();
  });
  it("con 1 UA de base y cursos de 2 UA no inventa crédito transferible", () => {
    const r = base({ m: [2, 2, 2, 2, 2] });
    const ruta = generarRuta({ ...datos(r), catalogo: CATALOGO_SINTETICO as Actividad[] });
    expect(ruta.uaTotal - ruta.meta).toBe(1); // excedente visible, no se guarda para otro diploma
  });
  it("sin alternativa informa el vacío y sigue con la siguiente familia", () => {
    const r = base({ q: { ...base().q, Q01: "A" }, m: [4, 4, 4, 4, 4] });
    const sinTec01 = CATALOGO_SINTETICO.filter((a) => a.familia !== "TEC-01");
    const ruta = generarRuta({ ...datos(r), catalogo: sinTec01 });
    expect(ruta.vacios).toContain("TEC-01");
    expect(ruta.objetivos.map((o) => o.familia)).not.toContain("TEC-01");
    expect(ruta.estado).toBe("completa");
  });
  it("falta de experiencia requerida deja la ruta pendiente de oferta", () => {
    const r = base({ m: [0, 0, 0, 0, 0] });
    const sinHistoria = CATALOGO_SINTETICO.filter((a) => a.id !== "I-02");
    const ruta = generarRuta({ ...datos(r), catalogo: sinHistoria });
    expect(ruta.estado).toBe("pendiente_oferta");
  });
  it("cancelación de alternativa: la otra la sustituye", () => {
    const [laura] = FIXTURES;
    const sin = CATALOGO_SINTETICO.map((a) => (a.id === "C-EST-02-1" ? { ...a, disponible: false } : a));
    const d = diagnosticar(BANCO, respuestasDeFixture(laura), sin);
    expect(d.ruta.seleccion).toContain("C-EST-02-2");
  });
  it("excluye cursos ya aprobados o consumidos", () => {
    const [laura] = FIXTURES;
    const d = diagnosticar(BANCO, respuestasDeFixture(laura), CATALOGO_SINTETICO, ["C-EST-02-1"]);
    expect(d.ruta.seleccion).not.toContain("C-EST-02-1");
    expect(d.ruta.seleccion).toContain("C-EST-02-2");
  });
  it("empate estable: mismo resultado con el catálogo en otro orden", () => {
    const [laura] = FIXTURES;
    const a = diagnosticar(BANCO, respuestasDeFixture(laura), CATALOGO_SINTETICO).ruta.seleccion;
    const b = diagnosticar(BANCO, respuestasDeFixture(laura), [...CATALOGO_SINTETICO].reverse()).ruta.seleccion;
    expect(b).toEqual(a);
  });
  it("valida la combinación que elige la persona", () => {
    const [laura] = FIXTURES;
    const { ruta } = diagnosticar(BANCO, respuestasDeFixture(laura), CATALOGO_SINTETICO);
    const eleccion = Object.fromEntries(ruta.objetivos.map((o) => [o.familia, o.alternativas.at(-1)!.id]));
    expect(validarSeleccion(ruta, eleccion).ok).toBe(true);
    delete eleccion["EST-02"];
    expect(validarSeleccion(ruta, eleccion).ok).toBe(false);
  });
});

describe("certificación Cultivando Confianza", () => {
  const [laura, , diana] = FIXTURES;
  const rutaLaura = diagnosticar(BANCO, respuestasDeFixture(laura), CATALOGO_SINTETICO).ruta;
  const rutaDiana = diagnosticar(BANCO, respuestasDeFixture(diana), CATALOGO_SINTETICO).ruta;

  it("12 UA técnica sola sí certifica si la ruta no exige experiencias", () => {
    const [, andres] = FIXTURES;
    const ruta = diagnosticar(BANCO, respuestasDeFixture(andres), CATALOGO_SINTETICO).ruta;
    expect(estadoCertificacion(ruta, ruta.seleccion, [], CATALOGO_SINTETICO).certificable).toBe(true);
  });
  it("12 UA sin todos los objetivos no certifica", () => {
    const otras = ["C-TEC-01-1", "C-TEC-02-1", "C-TEC-03-1", "C-TEC-04-1", "C-TEC-05-1", "C-TEC-06-1"];
    const e = estadoCertificacion(rutaLaura, otras, [], CATALOGO_SINTETICO);
    expect(e.certificable).toBe(false);
  });
  it("todos los objetivos con 11 UA no certifica", () => {
    const ruta = { ...rutaLaura, objetivos: rutaLaura.objetivos.map((o, i) => (i === 0 ? { ...o, alternativas: [{ ...o.alternativas[0], id: "X-1", ua: 1 }] } : o)) };
    const cat = [...CATALOGO_SINTETICO, { id: "X-1", familia: "EST-02", ua: 1, formato: "microcurso", disponible: true }];
    const e = estadoCertificacion(ruta, ["X-1", ...rutaLaura.seleccion.slice(1)], [], cat);
    expect(e.ua).toBe(11);
    expect(e.certificable).toBe(false);
  });
  it("Diana necesita sus dos experiencias inspiradoras", () => {
    const sinExperiencias = rutaDiana.seleccion.filter((id) => !id.startsWith("I-"));
    expect(estadoCertificacion(rutaDiana, sinExperiencias, [], CATALOGO_SINTETICO).certificable).toBe(false);
    expect(estadoCertificacion(rutaDiana, rutaDiana.seleccion, [], CATALOGO_SINTETICO).certificable).toBe(true);
  });
  it("no reutiliza actividades consumidas por un diploma anterior", () => {
    const e = estadoCertificacion(rutaLaura, rutaLaura.seleccion, ["C-EST-02-1"], CATALOGO_SINTETICO);
    expect(e.certificable).toBe(false);
  });
});

describe("Fundamentos de la Confianza", () => {
  it("F-TEC-01 va primero", () => {
    expect(puedeIniciar("F-TEC-02", [])).toBe(false);
    expect(puedeIniciar("F-TEC-02", ["F-TEC-01"])).toBe(true);
  });
  it("no permite taller fundamental virtual", () => {
    expect(sesionValidaParaFundamental("F-SOC-01", "virtual_sincronica", 90).ok).toBe(false);
    expect(sesionValidaParaFundamental("F-SOC-02", "presencial", 90).ok).toBe(true);
  });
  it("completo solo con los 9 cursos y la integradora ≥ 80 % (las opciones graves no bloquean, D-20)", () => {
    const todos = ["F-TEC-01", "F-TEC-02", "F-TEC-03", "F-TEC-04", "F-EST-01", "F-EST-02", "F-EST-03", "F-SOC-01", "F-SOC-02"];
    expect(estadoFundamentos({ aprobados: todos, integradora: { puntaje: 0.8, erroresCriticos: 0 } }).completo).toBe(true);
    expect(estadoFundamentos({ aprobados: todos, integradora: { puntaje: 0.9, erroresCriticos: 1 } }).completo).toBe(true);
    expect(estadoFundamentos({ aprobados: todos, integradora: { puntaje: 0.79 } }).completo).toBe(false);
    expect(estadoFundamentos({ aprobados: todos.slice(1), integradora: { puntaje: 1, erroresCriticos: 0 } }).siguiente).toBe("F-TEC-01");
  });
});

describe("reconocimientos y planeación", () => {
  it("constelaciones: una estrella por cada 5 cursos distintos, máximo 5, el conteo sigue", () => {
    const tec = Array.from({ length: 27 }, (_, i) => ({ id: `T${i}`, familia: "TEC-01" }));
    const c = constelaciones([...tec, { id: "T0", familia: "TEC-01" }]);
    expect(c.tecnica).toEqual({ nombre: "Orientador", cursos: 27, estrellas: 5 });
    expect(c.socioemocional.estrellas).toBe(0);
  });
  it("capacidad: 36 semanas, 50 cupos, 90 % → 1.800 teórica, 1.620 estimados, 108 sesiones", () => {
    expect(capacidadTalleres({ semanas: 36, cuposPorTaller: 50, finalizacion: 0.9 })).toEqual({
      capacidadTeorica: 1800,
      estimados: 1620,
      talleres: 72,
      miercoles: 36,
      sesiones: 108,
      diferenciaMeta: 12,
    });
  });
});

describe("catálogo EHS", async () => {
  const { cobertura, faltantesParaPublicar, posiblesDuplicados, similitud } = await import("@/lib/academico/catalogo");
  it("detecta nombres parecidos sin importar tildes", () => {
    expect(similitud("El poder del lenguaje claro", "Poder del LENGUAJE claro")).toBe(1);
    expect(posiblesDuplicados("Lenguaje claro para orientar", [{ id: "a", nombre: "El poder del lenguaje claro" }, { id: "b", nombre: "Mediación" }])[0].id).toBe("a");
  });
  it("cobertura: vacío, sin alternativa y cubierta", () => {
    const c = cobertura(
      [{ id: "TEC-01", nombre: "" }, { id: "TEC-02", nombre: "" }, { id: "TEC-03", nombre: "" }],
      [
        { id: "1", nombre: "", programa: "cultivando", familia_id: "TEC-02", estado: "publicado", ua: 2, inspiracion: false },
        { id: "2", nombre: "", programa: "cultivando", familia_id: "TEC-03", estado: "publicado", ua: 2, inspiracion: false },
        { id: "3", nombre: "", programa: "cultivando", familia_id: "TEC-03", estado: "publicado", ua: 1, inspiracion: false },
        { id: "4", nombre: "", programa: "cultivando", familia_id: "TEC-01", estado: "en_validacion", ua: 2, inspiracion: false },
      ],
    );
    expect(c.map((x) => x.estado)).toEqual(["vacio", "sin_alternativa", "cubierta"]);
  });
  it("no publica sin objetivos, evaluación, fuentes y UA justificadas", () => {
    const base = { id: "x", nombre: "x", programa: "cultivando", familia_id: "TEC-01", estado: "en_validacion", ua: 2, inspiracion: false };
    expect(faltantesParaPublicar(base)).toHaveLength(4);
    expect(faltantesParaPublicar({ ...base, objetivos: "o", criterio_aprobacion: "c", fuentes: [{}], justificacion_ua: "j" })).toEqual([]);
  });
});

describe("trazabilidad", async () => {
  const { VERIFICACION } = await import("@/lib/academico/trazabilidad");
  it("cubre las 19 situaciones con la familia correcta", () => {
    expect(VERIFICACION.map((v) => v.pregunta)).toEqual(BANCO.questions.map((q) => q.id));
    for (const v of VERIFICACION) expect(v.familia).toBe(BANCO.questions.find((q) => q.id === v.pregunta)!.family);
  });
});
