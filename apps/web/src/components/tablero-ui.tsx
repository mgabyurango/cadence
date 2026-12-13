// Piezas del tablero que no necesitan JavaScript en el navegador.
// Colores con nombre de la marca (globals.css): tinta, tinta-suave, linea, ladrillo, cerro. Sin hex.

import Link from "next/link";
import { numero } from "@/lib/formato";
import type { EstadoMeta } from "@/lib/tablero";

export const fmt = numero;

export const pct = (a: number, b: number) => (b > 0 ? (100 * a) / b : 0);

export function EtiquetaSimulado() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-dashed border-tinta-suave px-2.5 py-0.5 text-[11px] font-bold text-tinta-suave">
      <svg viewBox="0 0 12 12" className="size-3" aria-hidden><circle cx="6" cy="6" r="5" fill="none" stroke="currentColor" strokeDasharray="2 1.5" /></svg>
      datos simulados del piloto
    </span>
  );
}

export function EtiquetaReal() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-cerro-claro px-2.5 py-0.5 text-[11px] font-bold text-cerro-oscuro">
      <svg viewBox="0 0 12 12" className="size-3" aria-hidden><path d="M2.5 6.5l2.2 2.2L9.5 3.8" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
      datos reales
    </span>
  );
}

/** Bloque de un gráfico (línea de 3 px arriba, sin caja), con título, lectura y la tabla equivalente (accesibilidad). */
export function Figura({
  titulo,
  lectura,
  simulado,
  real,
  tabla,
  children,
  className = "",
}: {
  titulo: string;
  lectura?: React.ReactNode;
  simulado?: boolean;
  real?: boolean;
  tabla?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <figure className={`border-t-[3px] border-tinta pt-3.5 ${className}`}>
      <figcaption className="mb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xl font-semibold text-tinta">{titulo}</h3>
          {simulado && <EtiquetaSimulado />}
          {real && <EtiquetaReal />}
        </div>
        {lectura && <p className="mt-1 text-sm text-tinta-suave">{lectura}</p>}
      </figcaption>
      {children}
      {tabla && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer select-none font-bold text-ladrillo hover:underline">Ver como tabla</summary>
          <div className="mt-2 max-h-80 overflow-auto">{tabla}</div>
        </details>
      )}
    </figure>
  );
}

export function Tabla({ cabeza, filas, numericas = [] }: { cabeza: string[]; filas: React.ReactNode[][]; numericas?: number[] }) {
  return (
    <table className="w-full text-sm">
      <thead className="sticky top-0 bg-papel text-left text-xs font-bold tracking-wider text-tinta-suave uppercase">
        <tr>
          {cabeza.map((c, i) => (
            <th key={c} className={`py-1.5 pr-3 font-medium ${numericas.includes(i) ? "text-right" : ""}`}>{c}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {filas.map((f, j) => (
          <tr key={j} className="border-t border-linea">
            {f.map((c, i) => (
              <td key={i} className={`py-1.5 pr-3 ${numericas.includes(i) ? "text-right tabular-nums" : ""}`}>{c}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Indicador individual. `hero` = la única cifra protagonista de la página. */
export function Cifra({
  etiqueta,
  valor,
  detalle,
  hero,
  href,
  children,
}: {
  etiqueta: string;
  valor: string;
  detalle?: React.ReactNode;
  hero?: boolean;
  href?: string;
  children?: React.ReactNode;
}) {
  const cuerpo = (
    <>
      <p className={`${hero ? "text-6xl" : "text-5xl"} font-display leading-none font-normal text-tinta`}>{valor}</p>
      <p className="mt-2 text-[15px] leading-snug">{etiqueta}</p>
      {detalle && <p className="mt-1 text-sm text-tinta-suave">{detalle}</p>}
      {children}
    </>
  );
  // Misma forma que la pieza Cifras: cifra grande y delgada con una línea vertical a la izquierda.
  const clase = `block border-l border-linea px-5 ${href ? "transition hover:border-ladrillo" : ""}`;
  return href ? <Link href={href} className={clase}>{cuerpo}</Link> : <div className={clase}>{cuerpo}</div>;
}

/** Barra de progreso hacia una meta. */
export function Medidor({ valor, meta, etiqueta }: { valor: number; meta: number; etiqueta?: string }) {
  const p = Math.min(100, pct(valor, meta));
  return (
    <div className="mt-3">
      <div className="h-2 rounded-full bg-arena" role="meter" aria-valuemin={0} aria-valuemax={meta} aria-valuenow={valor} aria-label={etiqueta}>
        <div className="h-2 rounded-full bg-ladrillo" style={{ width: `${p}%` }} />
      </div>
      {etiqueta && <p className="mt-1 text-xs text-tinta-suave">{etiqueta}</p>}
    </div>
  );
}

const ESTADOS = {
  cumple: { color: "var(--color-cerro)", trazo: "white", texto: "Cumple", icono: "M3 6.5l2 2L9 4" },
  cerca: { color: "var(--color-lucero)", trazo: "var(--color-tinta)", texto: "Se cierra con quienes están a un paso", icono: "M6 3v3.5M6 8.6v.1" },
  riesgo: { color: "var(--color-curuba)", trazo: "var(--color-tinta)", texto: "En riesgo", icono: "M6 3v3.5M6 8.6v.1" },
  critico: { color: "var(--color-ladrillo)", trazo: "white", texto: "Crítico", icono: "M3.8 3.8l4.4 4.4M8.2 3.8L3.8 8.2" },
} as const satisfies Record<EstadoMeta, unknown>;

/** Estado con ícono + texto (nunca solo color). */
export function Estado({ estado }: { estado: EstadoMeta }) {
  const e = ESTADOS[estado];
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-tinta">
      <svg viewBox="0 0 12 12" className="size-3.5" aria-hidden>
        <circle cx="6" cy="6" r="6" fill={e.color} />
        <path d={e.icono} fill="none" stroke={e.trazo} strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      {e.texto}
    </span>
  );
}

/**
 * Barra horizontal (rankings y embudo). Tooltip con CSS al pasar el mouse.
 * `referencia` dibuja una línea punteada (p. ej. la meta del 10 %).
 */
export function BarraH({
  valor,
  max,
  color = "var(--color-ladrillo)",
  tooltip,
  referencia,
  alto = 12,
}: {
  valor: number;
  max: number;
  color?: string;
  tooltip?: React.ReactNode;
  referencia?: number;
  alto?: number;
}) {
  const ancho = Math.min(100, pct(valor, max));
  return (
    <div className="group relative w-full py-1">
      <div className="relative w-full" style={{ height: alto }}>
        <div className="absolute inset-y-0 left-0 rounded-r-[4px]" style={{ width: `${ancho}%`, background: color, minWidth: valor > 0 ? 2 : 0 }} />
        {referencia !== undefined && (
          <div
            className="absolute -inset-y-1 border-l-2 border-dashed border-cerro"
            style={{ left: `${Math.min(100, pct(referencia, max))}%` }}
          />
        )}
      </div>
      {tooltip && (
        <div className="pointer-events-none absolute left-1/2 top-full z-10 mt-1 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-tinta px-3 py-2 text-xs text-white group-hover:block">
          {tooltip}
        </div>
      )}
    </div>
  );
}
