/**
 * Temáticas y programas de Cuidadores de la Confianza: nombre, colores y símbolo.
 * Las clases van escritas completas para que Tailwind las encuentre.
 */
export type Tema = "tecnica" | "socioemocional" | "estrategica";
export type Programa = "fundamentos" | "cultivando";

export const TEMAS: Record<Tema, { nombre: string; simbolo: string; estampilla: string; fondo: string; suave: string; texto: string; color: string }> = {
  tecnica: {
    nombre: "Técnicas",
    simbolo: "/marca/tematica-tecnicas.svg",
    estampilla: "/marca/estampilla-tecnicas.svg",
    fondo: "bg-aguacero text-white",
    suave: "bg-aguacero-claro text-aguacero-oscuro",
    texto: "text-aguacero-oscuro",
    color: "#2F5FA7",
  },
  socioemocional: {
    nombre: "Socioemocionales",
    simbolo: "/marca/tematica-socioemocionales.svg",
    estampilla: "/marca/estampilla-socioemocionales.svg",
    fondo: "bg-curuba text-tinta",
    suave: "bg-curuba-claro text-curuba-oscuro",
    texto: "text-curuba-oscuro",
    color: "#E9687A",
  },
  estrategica: {
    nombre: "Estratégicas",
    simbolo: "/marca/tematica-estrategicas.svg",
    estampilla: "/marca/estampilla-estrategicas.svg",
    fondo: "bg-sietecueros text-white",
    suave: "bg-sietecueros-claro text-sietecueros-oscuro",
    texto: "text-sietecueros-oscuro",
    color: "#7B4FA6",
  },
};

export const PROGRAMAS: Record<Programa, { nombre: string; simbolo: string; simboloClaro: string; estampilla: string; suave: string; texto: string }> = {
  fundamentos: {
    nombre: "Fundamentos de la Confianza",
    simbolo: "/marca/programa-fundamentos.svg",
    simboloClaro: "/marca/programa-fundamentos-claro.svg",
    estampilla: "/marca/estampilla-fundamentos.svg",
    suave: "bg-ladrillo-claro text-ladrillo-oscuro",
    texto: "text-ladrillo-oscuro",
  },
  cultivando: {
    nombre: "Cultivando Confianza",
    simbolo: "/marca/programa-cultivando.svg",
    simboloClaro: "/marca/programa-cultivando-claro.svg",
    estampilla: "/marca/estampilla-cultivando.svg",
    suave: "bg-cerro-claro text-cerro-oscuro",
    texto: "text-cerro-oscuro",
  },
};

/** Fundamentos: 4 cursos técnicos, 3 estratégicos y 2 talleres socioemocionales; la estrella es la evaluación integradora. */
export const FUNDAMENTOS_POR_TEMA: Record<Tema, number> = { tecnica: 4, estrategica: 3, socioemocional: 2 };
