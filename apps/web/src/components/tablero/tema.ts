import { numero } from "@/lib/formato";

// Paleta de la marca Cuidadores de la Confianza (globals.css). Se usan las variables CSS, no el hex:
// sirven igual en SVG (fill/stroke) y en style={{ background }}. Lucero (la mascota) nunca va dentro de una gráfica.

const v = (c: string) => `var(--color-${c})`;
/** Mezcla de un color de la marca con blanco (para escalas secuenciales). */
const suave = (c: string, p: number) => `color-mix(in srgb, ${v(c)} ${p}%, white)`;

export const T = {
  // Marca (superficies y acentos, no para marcas finas de datos)
  amarillo: v("lucero"),
  amarilloSuave: v("lucero-claro"),
  rojo: v("ladrillo"), // el valor propio o destacado
  rojoOscuro: v("ladrillo-oscuro"),
  // Chrome
  tinta: v("tinta"),
  secundario: v("tinta-suave"),
  grilla: v("arena"),
  base: v("linea"),
  pagina: v("papel"),
  superficie: "white",
  apagado: v("linea"), // series no destacadas
  grisDato: v("tinta"), // el valor normal va en tinta, como en GraficaPastillas
  meta: v("cerro"), // líneas de meta, punteadas
  // Categórica: presencial, virtual en vivo, virtual a su ritmo
  modalidad: [v("ladrillo"), v("sietecueros"), v("aguacero")],
  // Ordinal ladrillo para el embudo (de claro a oscuro)
  embudo: [suave("ladrillo", 35), suave("ladrillo", 60), v("ladrillo"), v("ladrillo-oscuro"), `color-mix(in srgb, ${v("ladrillo-oscuro")} 70%, ${v("tinta")})`],
  // Secuencial ladrillo para mapa de calor (cerca de cero se funde con la superficie)
  calor: [suave("ladrillo", 10), suave("ladrillo", 22), suave("ladrillo", 38), suave("ladrillo", 58), v("ladrillo"), v("ladrillo-oscuro"), `color-mix(in srgb, ${v("ladrillo-oscuro")} 70%, ${v("tinta")})`],
  // Cero en el mapa de calor
  vacio: v("papel"),
  // Estados reservados (siempre con ícono + texto)
  estado: { cumple: v("cerro"), cerca: v("lucero"), riesgo: v("curuba"), critico: v("ladrillo") },
};

export const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export const NOMBRE_MODALIDAD = ["Presencial", "Virtual en vivo (Teams)", "Virtual a su ritmo (Moodle)"];
export const NOMBRE_CANAL: Record<string, string> = {
  presencial: "Presencial",
  telefonico: "Telefónico",
  virtual: "Virtual",
  territorial: "Territorial",
  backoffice: "Back office",
};
export const NOMBRE_TIPO: Record<string, string> = { servidor_publico: "Servidor/a público/a", contratista: "Contratista" };

export const fmt = numero;
export const pct = (a: number, b: number) => (b > 0 ? (100 * a) / b : NaN);
