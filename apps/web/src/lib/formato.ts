// Formato de números y fechas idéntico en el servidor y en el navegador.
// No usamos toLocaleString: Node y cada navegador traen datos de idioma distintos
// ("12 de dic." vs "12 de dic"), y esa diferencia rompe la hidratación de React.

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const BOGOTA_MS = -5 * 3600 * 1000; // Colombia no tiene horario de verano

/** 1234567.891 → "1.234.567,9" (dec = 1). Null, undefined o NaN → "—". */
export function numero(n: number | null | undefined, dec = 0): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  const [ent, frac] = Math.abs(n).toFixed(dec).split(".");
  const miles = ent.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const signo = n < 0 && Number(Math.abs(n).toFixed(dec)) !== 0 ? "-" : "";
  return signo + miles + (frac ? `,${frac}` : "");
}

/** Partes de una fecha en hora de Bogotá. */
function partes(fecha: string | Date) {
  const t = (typeof fecha === "string" ? Date.parse(fecha.length === 10 ? `${fecha}T12:00:00-05:00` : fecha) : fecha.getTime()) + BOGOTA_MS;
  const d = new Date(t);
  return { anio: d.getUTCFullYear(), mes: d.getUTCMonth(), dia: d.getUTCDate(), hora: d.getUTCHours(), min: d.getUTCMinutes() };
}

/** "12 de diciembre de 2026" */
export function fechaLarga(fecha: string | Date) {
  const p = partes(fecha);
  return `${p.dia} de ${MESES[p.mes]} de ${p.anio}`;
}

/** "12 dic" */
export function fechaCorta(fecha: string | Date) {
  const p = partes(fecha);
  return `${p.dia} ${MESES_CORTOS[p.mes]}`;
}

/** "12 de diciembre de 2026, 10:22 p. m." */
export function fechaHora(fecha: string | Date) {
  const p = partes(fecha);
  const h12 = p.hora % 12 === 0 ? 12 : p.hora % 12;
  return `${fechaLarga(fecha)}, ${h12}:${String(p.min).padStart(2, "0")} ${p.hora < 12 ? "a. m." : "p. m."}`;
}

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

/** "martes 13 de enero, 9:00 a. m." (hora de Bogotá, sin año) */
export function diaHora(fecha: string | Date) {
  const p = partes(fecha);
  const semana = DIAS[new Date(Date.UTC(p.anio, p.mes, p.dia)).getUTCDay()];
  const h12 = p.hora % 12 === 0 ? 12 : p.hora % 12;
  return `${semana} ${p.dia} de ${MESES[p.mes]}, ${h12}:${String(p.min).padStart(2, "0")} ${p.hora < 12 ? "a. m." : "p. m."}`;
}
