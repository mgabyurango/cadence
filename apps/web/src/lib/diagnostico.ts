// Lógica pura (sirve en servidor y navegador).
import type { FilaEntidad } from "@/lib/tablero";

// ---------- Diagnóstico por entidad ----------

export type EstadoMeta = "cumple" | "cerca" | "riesgo" | "critico";

/** Qué le falta a cada entidad para el 10 % y cómo cerrarlo. */
export function diagnosticoEntidad(e: Pick<FilaEntidad, "meta" | "certificados" | "listos_sin_emitir" | "a_un_paso">): { estado: EstadoMeta; faltan: number; accion: string } {
  const faltan = Math.max(0, e.meta - e.certificados);
  if (faltan === 0) return { estado: "cumple", faltan, accion: "Mantener: invitar a ciclo 2 y 3 para recurrencia" };
  const porEmitir = Math.min(faltan, e.listos_sin_emitir);
  const conUnaMas = Math.min(faltan - porEmitir, e.a_un_paso);
  const resto = faltan - porEmitir - conUnaMas;
  const partes = [];
  if (porEmitir) partes.push(`emitir ${porEmitir} certificado${porEmitir > 1 ? "s" : ""}`);
  if (conUnaMas) partes.push(`${conUnaMas} con 2 sesiones a 1 sesión más`);
  if (resto) partes.push(`${resto} personas nuevas en ruta`);
  const accion = partes.join(" · ").replace(/^./, (c) => c.toUpperCase());
  if (resto === 0) return { estado: "cerca", faltan, accion };
  return { estado: resto > e.meta / 2 ? "critico" : "riesgo", faltan, accion };
}

