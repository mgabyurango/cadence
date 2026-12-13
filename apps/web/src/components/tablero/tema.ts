// Paleta inspirada en la marca Bogotá (rojo, amarillo, grises). Validada con scripts/validate_palette.js (skill dataviz).

export const T = {
  // Marca (superficies y acentos, no para marcas finas de datos)
  amarillo: "#FFCD00",
  amarilloSuave: "#FFF6CC",
  rojo: "#C8102E",
  rojoOscuro: "#8A0C20",
  // Chrome
  tinta: "#1D1D1B",
  secundario: "#5F5F5F",
  grilla: "#E6E6E6",
  base: "#BDBDBD",
  pagina: "#F5F5F2",
  superficie: "#FFFFFF",
  apagado: "#CFCFCF", // series no destacadas
  grisDato: "#4A4A4A",
  // Categórica (PASS light): presencial, virtual en vivo, virtual a su ritmo
  modalidad: ["#C8102E", "#E8A300", "#2E6DA4"],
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

export const fmt = (n: number | null | undefined, dec = 0) =>
  n === null || n === undefined || !Number.isFinite(n)
    ? "—"
    : n.toLocaleString("es-CO", { minimumFractionDigits: dec, maximumFractionDigits: dec });
export const pct = (a: number, b: number) => (b > 0 ? (100 * a) / b : NaN);
