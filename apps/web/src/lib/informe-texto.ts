// Lógica pura: sirve en servidor y navegador.
import type { InformeContenido } from "@/lib/informes";

/** Texto plano (para abrir en el correo propio con mailto: o copiar). */
export function informeTexto(entidad: string, anio: number, c: InformeContenido) {
  return [
    c.titular,
    `${entidad} · ${anio}`,
    "",
    c.saludo,
    "",
    `${c.dato_destacado.cifra}: ${c.dato_destacado.texto}`,
    "",
    "LO QUE LOGRARON",
    ...c.logros.map((l) => `✓ ${l.titulo}. ${l.detalle}`),
    "",
    "DÓNDE PUEDEN GANAR MÁS",
    ...c.oportunidades.flatMap((o) => [`• ${o.titulo}. ${o.detalle}`, `  → ${o.accion}`]),
    "",
    `PRÓXIMO PASO: ${c.proximo_paso}`,
    "",
    c.cierre,
    "",
    "Equipo de Cuidadores de la Confianza · Secretaría General",
  ].join("\n");
}
