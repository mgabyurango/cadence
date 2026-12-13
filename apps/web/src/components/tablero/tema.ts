import { numero } from "@/lib/formato";

// Paleta inspirada en la marca Bogotá (rojo, amarillo, grises). Validada con scripts/validate_palette.js (skill dataviz).

export const T = {
  // Marca (superficies y acentos, no para marcas finas de datos)
  amarillo: "#FFC233",
  amarilloSuave: "#FFF0C7",
  rojo: "#C4472D",
  rojoOscuro: "#9C3520",
  // Chrome
  tinta: "#1E2235",
  secundario: "#55586B",
  grilla: "#E6E6E6",
  base: "#BDBDBD",
  pagina: "#FAF6EE",
  superficie: "#FFFFFF",
  apagado: "#CFCFCF", // series no destacadas
  grisDato: "#4A4A4A",
  // Categórica (PASS light): presencial, virtual en vivo, virtual a su ritmo
  modalidad: ["#C4472D", "#E8A300", "#2E6DA4"],
  // Ordinal rojo (PASS --ordinal) para el embudo
  embudo: ["#F2A0AA", "#E5677A", "#D2334B", "#AE1430", "#7F0C22"],
  // Secuencial rojo para mapa de calor (cerca de cero se funde con la superficie)
  calor: ["#FBE7EA", "#F6C3CA", "#F2A0AA", "#E5677A", "#D2334B", "#AE1430", "#7F0C22"],
  // Estados reservados (siempre con ícono + texto)
  estado: { cumple: "#0AAC23", cerca: "#FBB315", riesgo: "#F18A59", critico: "#DC3C3D" },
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
