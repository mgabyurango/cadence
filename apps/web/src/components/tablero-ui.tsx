// Piezas del tablero que no necesitan JavaScript en el navegador.
// Colores: tinta #1D1D1B, secundario #5F5F5F, grilla #E6E6E6, rampa azul secuencial, estados reservados.

import Link from "next/link";
import type { EstadoMeta } from "@/lib/tablero";

export const fmt = (n: number | null | undefined, dec = 0) =>
  n === null || n === undefined || Number.isNaN(n)
    ? "—"
    : n.toLocaleString("es-CO", { minimumFractionDigits: dec, maximumFractionDigits: dec });

export const pct = (a: number, b: number) => (b > 0 ? (100 * a) / b : 0);

export function EtiquetaSimulado() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-dashed border-[#5F5F5F] px-2 py-0.5 text-[11px] font-medium text-[#5F5F5F]">
      <svg viewBox="0 0 12 12" className="size-3" aria-hidden><circle cx="6" cy="6" r="5" fill="none" stroke="currentColor" strokeDasharray="2 1.5" /></svg>
      datos simulados del piloto
    </span>
  );
}

export function EtiquetaReal() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[#006c10] px-2 py-0.5 text-[11px] font-medium text-[#006c10]">
      <svg viewBox="0 0 12 12" className="size-3" aria-hidden><path d="M2.5 6.5l2.2 2.2L9.5 3.8" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
      datos reales
    </span>
  );
}

/** Tarjeta de un gráfico, con título, lectura y la tabla equivalente (accesibilidad). */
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
    <figure className={`rounded-3xl border border-[#E6E6E6] bg-white p-5 ${className}`}>
      <figcaption className="mb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-[#1D1D1B]">{titulo}</h3>
          {simulado && <EtiquetaSimulado />}
          {real && <EtiquetaReal />}
        </div>
        {lectura && <p className="mt-1 text-sm text-[#5F5F5F]">{lectura}</p>}
      </figcaption>
      {children}
      {tabla && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer select-none text-[#5F5F5F] hover:text-[#1D1D1B]">Ver como tabla</summary>
          <div className="mt-2 max-h-80 overflow-auto">{tabla}</div>
        </details>
      )}
    </figure>
  );
}

export function Tabla({ cabeza, filas, numericas = [] }: { cabeza: string[]; filas: React.ReactNode[][]; numericas?: number[] }) {
  return (
    <table className="w-full text-sm">
      <thead className="sticky top-0 bg-white text-left text-xs text-[#5F5F5F]">
        <tr>
          {cabeza.map((c, i) => (
            <th key={c} className={`py-1.5 pr-3 font-medium ${numericas.includes(i) ? "text-right" : ""}`}>{c}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {filas.map((f, j) => (
          <tr key={j} className="border-t border-[#E6E6E6]">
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
      <p className="text-sm text-[#5F5F5F]">{etiqueta}</p>
      <p className={`${hero ? "text-5xl" : "text-3xl"} mt-1 font-semibold tracking-tight text-[#1D1D1B]`}>{valor}</p>
      {detalle && <p className="mt-1 text-sm text-[#5F5F5F]">{detalle}</p>}
      {children}
    </>
  );
  const clase = `block rounded-3xl border border-[#E6E6E6] bg-white p-5 ${href ? "transition hover:border-[#C8102E]" : ""}`;
  return href ? <Link href={href} className={clase}>{cuerpo}</Link> : <div className={clase}>{cuerpo}</div>;
}

/** Barra de progreso hacia una meta. */
export function Medidor({ valor, meta, etiqueta }: { valor: number; meta: number; etiqueta?: string }) {
  const p = Math.min(100, pct(valor, meta));
  return (
    <div className="mt-3">
      <div className="h-2 rounded-full bg-[#E6E6E6]" role="meter" aria-valuemin={0} aria-valuemax={meta} aria-valuenow={valor} aria-label={etiqueta}>
        <div className="h-2 rounded-full bg-[#C8102E]" style={{ width: `${p}%` }} />
      </div>
      {etiqueta && <p className="mt-1 text-xs text-[#5F5F5F]">{etiqueta}</p>}
    </div>
  );
}

const ESTADOS = {
  cumple: { color: "#0aac23", texto: "Cumple", icono: "M3 6.5l2 2L9 4" },
  cerca: { color: "#fbb315", texto: "Se cierra con 1 sesión", icono: "M6 3v3.5M6 8.6v.1" },
  riesgo: { color: "#f18a59", texto: "En riesgo", icono: "M6 3v3.5M6 8.6v.1" },
  critico: { color: "#dc3c3d", texto: "Crítico", icono: "M3.8 3.8l4.4 4.4M8.2 3.8L3.8 8.2" },
} as const satisfies Record<EstadoMeta, unknown>;

/** Estado con ícono + texto (nunca solo color). */
export function Estado({ estado }: { estado: EstadoMeta }) {
  const e = ESTADOS[estado];
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-[#1D1D1B]">
      <svg viewBox="0 0 12 12" className="size-3.5" aria-hidden>
        <circle cx="6" cy="6" r="6" fill={e.color} />
        <path d={e.icono} fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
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
  color = "#C8102E",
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
        <div className="absolute inset-y-0 left-0 rounded-r" style={{ width: `${ancho}%`, background: color, minWidth: valor > 0 ? 2 : 0 }} />
        {referencia !== undefined && (
          <div
            className="absolute -inset-y-1 border-l-[1.5px] border-dashed border-[#5F5F5F]"
            style={{ left: `${Math.min(100, pct(referencia, max))}%` }}
          />
        )}
      </div>
      {tooltip && (
        <div className="pointer-events-none absolute left-1/2 top-full z-10 mt-1 hidden -translate-x-1/2 whitespace-nowrap rounded-md border border-[#E6E6E6] bg-white px-3 py-2 text-xs text-[#1D1D1B] shadow-md group-hover:block">
          {tooltip}
        </div>
      )}
    </div>
  );
}
