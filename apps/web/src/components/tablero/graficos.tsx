"use client";

// Gráficos SVG/HTML sin dependencias, con la paleta de la marca (variables CSS de globals.css).
// Reglas: un solo eje, marcas delgadas con punta redondeada de 4px, separación de 2px,
// grilla tenue, tooltip al pasar el mouse, clic para filtrar cuando aplica.

import { useRef, useState } from "react";
import { fmt, MESES, T } from "./tema";
import { useTip } from "./tip";
import { Lucero } from "@/components/lucero";

function escala(max: number) {
  const paso0 = Math.pow(10, Math.floor(Math.log10(Math.max(max, 1))));
  const paso = [1, 2, 2.5, 5, 10].map((m) => m * paso0).find((p) => max / p <= 5) ?? paso0 * 10;
  const tope = Math.max(paso, Math.ceil(max / paso) * paso);
  const marcas: number[] = [];
  for (let v = 0; v <= tope + 1e-9; v += paso) marcas.push(v);
  return { tope, marcas };
}

const mesDe = (iso: string) => Number(iso.slice(5, 7)) - 1;
const fechaCorta = (iso: string) => `${Number(iso.slice(8, 10))} ${MESES[mesDe(iso)]}`;

export type Serie = { nombre: string; color: string; valores: number[] };

/** Columnas apiladas por semana. `activa` atenúa lo que no está seleccionado. */
export function ColumnasSemana({
  semanas,
  series,
  alto = 260,
  onSemana,
  rango,
}: {
  semanas: string[];
  series: Serie[];
  alto?: number;
  onSemana?: (i: number) => void;
  rango?: [number, number]; // meses visibles (0–11)
}) {
  const { mostrar, ocultar } = useTip();
  const [hover, setHover] = useState<number | null>(null);
  const W = 900, H = alto, M = { t: 10, r: 6, b: 26, l: 40 };
  const totales = semanas.map((_, i) => series.reduce((s, x) => s + (x.valores[i] ?? 0), 0));
  // recorta a las semanas con datos (y al rango de meses)
  let a = totales.findIndex((t) => t > 0), b = totales.length - 1 - [...totales].reverse().findIndex((t) => t > 0);
  if (a < 0) { a = 0; b = semanas.length - 1; }
  if (rango) {
    const dentro = semanas.map((s, i) => [i, mesDe(s)] as const).filter(([, m]) => m >= rango[0] && m <= rango[1]).map(([i]) => i);
    if (dentro.length) { a = Math.max(a, dentro[0]); b = Math.min(b, dentro[dentro.length - 1]); }
  }
  const idx = Array.from({ length: Math.max(0, b - a + 1) }, (_, k) => a + k);
  const { tope, marcas } = escala(Math.max(1, ...idx.map((i) => totales[i])));
  const iw = W - M.l - M.r, ih = H - M.t - M.b;
  const banda = iw / Math.max(idx.length, 1);
  const bw = Math.min(24, Math.max(2, banda - 2));
  const y = (v: number) => M.t + ih - (v / tope) * ih;

  if (!idx.length || totales.every((t) => t === 0)) return <Vacio />;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Asistencias por semana" onMouseLeave={() => { setHover(null); ocultar(); }}>
      {marcas.map((m) => (
        <g key={m}>
          <line x1={M.l} x2={W - M.r} y1={y(m)} y2={y(m)} stroke={m === 0 ? T.base : T.grilla} />
          <text x={M.l - 6} y={y(m) + 4} textAnchor="end" fontSize={11} fill={T.secundario}>{fmt(m)}</text>
        </g>
      ))}
      {idx.map((i, k) => {
        const x = M.l + k * banda + (banda - bw) / 2;
        let acum = 0;
        const visibles = series.map((s, j) => ({ s, j, v: s.valores[i] ?? 0 })).filter((z) => z.v > 0);
        const mes = mesDe(semanas[i]);
        const etiqueta = k === 0 || mesDe(semanas[idx[k - 1]]) !== mes;
        return (
          <g key={i} opacity={hover === null || hover === i ? 1 : 0.4}>
            {visibles.map(({ s, v }, n) => {
              const y0 = y(acum), y1 = y(acum + v);
              acum += v;
              const h = Math.max(0, y0 - y1 - (n > 0 ? 2 : 0));
              const r = n === visibles.length - 1 ? Math.min(4, bw / 2, h) : 0;
              return (
                <path key={s.nombre} fill={s.color}
                  d={`M${x},${y1 + h} V${y1 + r} Q${x},${y1} ${x + r},${y1} H${x + bw - r} Q${x + bw},${y1} ${x + bw},${y1 + r} V${y1 + h} Z`} />
              );
            })}
            {etiqueta && <text x={x} y={H - 8} fontSize={11} fill={T.secundario}>{MESES[mes]}</text>}
            <rect x={M.l + k * banda} y={M.t} width={banda} height={ih} fill="transparent"
              style={{ cursor: onSemana ? "pointer" : "default" }}
              onClick={() => onSemana?.(i)}
              onMouseMove={(e) => {
                setHover(i);
                mostrar(e, (
                  <>
                    <p className="font-semibold">Semana del {fechaCorta(semanas[i])}</p>
                    {series.map((s) => (
                      <p key={s.nombre} className="flex items-center gap-2">
                        <span className="inline-block size-2 rounded-sm" style={{ background: s.color }} />
                        {s.nombre}: <b>{fmt(s.valores[i] ?? 0)}</b>
                      </p>
                    ))}
                    <p className="mt-1 border-t border-white/20 pt-1">Total: <b>{fmt(totales[i])}</b></p>
                    {onSemana && <p className="text-white/60">Clic: filtrar ese mes</p>}
                  </>
                ));
              }} />
          </g>
        );
      })}
    </svg>
  );
}

/** Línea acumulada con referencia punteada y etiqueta directa al final. */
export function LineaAcumulada({
  semanas,
  valores,
  meta,
  etiquetaMeta,
  color = T.rojo,
  hasta,
  ancho = 640,
}: {
  semanas: string[];
  valores: number[];
  meta: number;
  etiquetaMeta: string;
  color?: string;
  hasta: number; // último índice de semana con datos (hoy)
  ancho?: number;
}) {
  const { mostrar, ocultar } = useTip();
  const ref = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const W = ancho, H = 300, M = { t: 18, r: 50, b: 26, l: 46 };
  const n = semanas.length;
  const { tope, marcas } = escala(Math.max(meta * 1.1, ...valores));
  const iw = W - M.l - M.r, ih = H - M.t - M.b;
  const x = (i: number) => M.l + (i / Math.max(1, n - 1)) * iw;
  const y = (v: number) => M.t + ih - (v / tope) * ih;
  const ult = Math.min(hasta, n - 1);
  const pts = valores.slice(0, ult + 1).map((v, i) => `${x(i)},${y(v)}`);

  return (
    <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Certificados acumulados"
      onMouseLeave={() => { setHover(null); ocultar(); }}
      onMouseMove={(e) => {
        const r = ref.current!.getBoundingClientRect();
        const px = ((e.clientX - r.left) / r.width) * W;
        const i = Math.max(0, Math.min(ult, Math.round(((px - M.l) / iw) * (n - 1))));
        setHover(i);
        mostrar(e, (
          <>
            <p className="font-semibold">Semana del {fechaCorta(semanas[i])}</p>
            <p>Certificados acumulados: <b>{fmt(valores[i])}</b></p>
            <p className="text-white/70">{fmt((100 * valores[i]) / Math.max(1, meta))} % de {etiquetaMeta.toLowerCase()}</p>
          </>
        ));
      }}>
      {marcas.map((m) => (
        <g key={m}>
          <line x1={M.l} x2={W - M.r} y1={y(m)} y2={y(m)} stroke={m === 0 ? T.base : T.grilla} />
          <text x={M.l - 6} y={y(m) + 4} textAnchor="end" fontSize={11} fill={T.secundario}>{fmt(m)}</text>
        </g>
      ))}
      {semanas.map((s, i) => {
        const mes = mesDe(s);
        if ((i > 0 && mesDe(semanas[i - 1]) === mes) || s.slice(0, 4) !== semanas[n - 1].slice(0, 4)) return null;
        return <text key={s} x={x(i)} y={H - 8} fontSize={11} fill={T.secundario}>{MESES[mes]}</text>;
      })}
      <line x1={M.l} x2={W - M.r} y1={y(meta)} y2={y(meta)} stroke={T.meta} strokeWidth={2} strokeDasharray="6 4" />
      <text x={M.l + 6} y={y(meta) - 6} fontSize={11} fontWeight={700} fill="var(--color-cerro-oscuro)">{etiquetaMeta} · {fmt(meta)}</text>
      {pts.length > 1 && (
        <>
          <path d={`M${pts.join(" L")} L${x(ult)},${y(0)} L${x(0)},${y(0)} Z`} fill={color} opacity={0.1} />
          <path d={`M${pts.join(" L")}`} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
          <circle cx={x(ult)} cy={y(valores[ult])} r={4.5} fill={color} stroke={T.superficie} strokeWidth={2} />
          <text x={x(ult) + 8} y={y(valores[ult]) + 4} fontSize={13} fontWeight={700} fill={T.tinta}>{fmt(valores[ult])}</text>
        </>
      )}
      {hover !== null && (
        <>
          <line x1={x(hover)} x2={x(hover)} y1={M.t} y2={y(0)} stroke={T.base} />
          <circle cx={x(hover)} cy={y(valores[hover])} r={4.5} fill={color} stroke={T.superficie} strokeWidth={2} />
        </>
      )}
    </svg>
  );
}

/** Líneas por mes (pocas series), con etiqueta directa al final de cada una. */
export function LineasMes({ series, meses, sufijo = "", marca }: {
  series: Serie[]; meses: number[]; sufijo?: string; marca?: { mes: number; etiqueta: string };
}) {
  const { mostrar, ocultar } = useTip();
  const W = 640, H = 240, M = { t: 14, r: 170, b: 26, l: 44 };
  const vals = series.flatMap((s) => s.valores.filter((v) => Number.isFinite(v)));
  if (!vals.length || meses.length === 0) return <Vacio />;
  const { tope, marcas } = escala(Math.max(...vals) * 1.15);
  const iw = W - M.l - M.r, ih = H - M.t - M.b;
  const x = (k: number) => M.l + (meses.length === 1 ? iw / 2 : (k / (meses.length - 1)) * iw);
  const y = (v: number) => M.t + ih - (v / tope) * ih;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Evolución mensual" onMouseLeave={ocultar}>
      {marcas.map((m) => (
        <g key={m}>
          <line x1={M.l} x2={W - M.r} y1={y(m)} y2={y(m)} stroke={m === 0 ? T.base : T.grilla} />
          <text x={M.l - 6} y={y(m) + 4} textAnchor="end" fontSize={11} fill={T.secundario}>{fmt(m, m % 1 ? 1 : 0)}{sufijo}</text>
        </g>
      ))}
      {meses.map((m, k) => <text key={m} x={x(k)} y={H - 8} textAnchor="middle" fontSize={11} fill={T.secundario}>{MESES[m]}</text>)}
      {marca && meses.includes(marca.mes) && (() => {
        const k = meses.indexOf(marca.mes);
        const mx = k === 0 ? x(0) : (x(k - 1) + x(k)) / 2; // entre el mes anterior y el de arranque
        return (
          <g>
            <line x1={mx} x2={mx} y1={M.t} y2={M.t + ih} stroke={T.tinta} strokeDasharray="4 3" strokeWidth={1.5} />
            <text x={mx + 5} y={M.t + 10} fontSize={11} fill={T.tinta}>{marca.etiqueta}</text>
          </g>
        );
      })()}
      {series.map((s) => {
        const p = s.valores.map((v, k) => (Number.isFinite(v) ? `${x(k)},${y(v)}` : null)).filter(Boolean);
        const ultimoK = s.valores.length - 1;
        return (
          <g key={s.nombre}>
            {p.length > 1 && <path d={`M${p.join(" L")}`} fill="none" stroke={s.color} strokeWidth={2} />}
            {s.valores.map((v, k) => Number.isFinite(v) && (
              <circle key={k} cx={x(k)} cy={y(v)} r={4.5} fill={s.color} stroke={T.superficie} strokeWidth={2}
                onMouseMove={(e) => mostrar(e, <><b>{s.nombre}</b> · {MESES[meses[k]]}: {fmt(v, 1)}{sufijo}</>)} />
            ))}
            {Number.isFinite(s.valores[ultimoK]) && (
              <text x={x(ultimoK) + 10} y={y(s.valores[ultimoK]) + 4} fontSize={12} fill={T.tinta}>
                <tspan fontWeight={700}>{fmt(s.valores[ultimoK], 1)}{sufijo}</tspan> {s.nombre}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export type ItemBarra = {
  clave: string | number;
  etiqueta: React.ReactNode;
  sub?: React.ReactNode;
  valor: number;
  texto: string;
  color?: string;
  tip?: React.ReactNode;
  activo?: boolean;
};

/** Barras horizontales en HTML (etiquetas largas sin recortar). Clic opcional para filtrar. */
export function BarrasH({
  items,
  max,
  referencia,
  onClick,
  alto = 10,
  anchoEtiqueta = "40%",
}: {
  items: ItemBarra[];
  max?: number;
  referencia?: { valor: number; etiqueta: string };
  onClick?: (clave: string | number) => void;
  alto?: number;
  anchoEtiqueta?: string;
}) {
  const { mostrar, ocultar } = useTip();
  const tope = max ?? Math.max(1, ...items.map((i) => i.valor), referencia?.valor ?? 0);
  if (!items.length) return <Vacio />;
  return (
    <ul className="space-y-1" onMouseLeave={ocultar}>
      {items.map((it) => {
        const w = Math.max(0, Math.min(100, (100 * it.valor) / tope));
        return (
          <li key={it.clave}>
            <button
              type="button"
              disabled={!onClick}
              onClick={() => onClick?.(it.clave)}
              onMouseMove={(e) => it.tip && mostrar(e, it.tip)}
              className={`grid w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm transition ${onClick ? "cursor-pointer hover:bg-lucero-claro" : "cursor-default"} ${it.activo ? "bg-lucero-claro ring-1 ring-tinta" : ""}`}
              style={{ gridTemplateColumns: `${anchoEtiqueta} 1fr 4.5rem` }}
            >
              <span className="min-w-0">
                <span className="block truncate text-tinta">{it.etiqueta}</span>
                {it.sub && <span className="block truncate text-xs text-tinta-suave">{it.sub}</span>}
              </span>
              <span className="relative block" style={{ height: alto }}>
                <span className="absolute inset-y-0 left-0 rounded-r-[4px]" style={{ width: `${w}%`, minWidth: it.valor > 0 ? 3 : 0, background: it.color ?? T.grisDato }} />
                {referencia && (
                  <span className="absolute -inset-y-1.5 border-l-2 border-dashed border-cerro" style={{ left: `${Math.min(100, (100 * referencia.valor) / tope)}%` }} />
                )}
              </span>
              <span className="text-right font-display font-semibold tabular-nums text-tinta">{it.texto}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Mapa de calor filas × meses. */
export function MapaCalor({
  filas,
  meses,
  valores,
  onFila,
  activa,
}: {
  filas: { clave: string; etiqueta: string }[];
  meses: number[];
  valores: number[][]; // [fila][mes]
  onFila?: (clave: string) => void;
  activa?: (clave: string) => boolean;
}) {
  const { mostrar, ocultar } = useTip();
  const max = Math.max(1, ...valores.flat());
  const color = (v: number) => (v <= 0 ? T.vacio : T.calor[Math.min(T.calor.length - 1, Math.floor((v / max) * (T.calor.length - 0.001)))]);
  if (!filas.length) return <Vacio />;
  return (
    <div className="overflow-x-auto" onMouseLeave={ocultar}>
      <table className="w-full border-separate" style={{ borderSpacing: 2 }}>
        <thead>
          <tr>
            <th />
            {meses.map((m) => <th key={m} className="text-center text-[11px] font-normal text-tinta-suave">{MESES[m]}</th>)}
          </tr>
        </thead>
        <tbody>
          {filas.map((f, i) => (
            <tr key={f.clave}>
              <th className="pr-2 text-left text-xs font-normal">
                <button type="button" onClick={() => onFila?.(f.clave)}
                  className={`max-w-56 truncate text-left hover:text-ladrillo ${activa?.(f.clave) ? "font-semibold text-ladrillo" : "text-tinta"}`}>
                  {f.etiqueta}
                </button>
              </th>
              {meses.map((m, k) => (
                <td key={m} className="h-7 min-w-9 rounded-[4px]" style={{ background: color(valores[i][k]) }}
                  onMouseMove={(e) => mostrar(e, <><b>{f.etiqueta}</b> · {MESES[m]}<br />{fmt(valores[i][k])} asistencias válidas</>)} />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-2 flex items-center gap-2 text-[11px] text-tinta-suave">
        <span>0</span>
        <span className="flex h-2 w-40 overflow-hidden rounded-full">{T.calor.map((c) => <span key={c} className="flex-1" style={{ background: c }} />)}</span>
        <span>{fmt(max)} asistencias</span>
      </div>
    </div>
  );
}

export function Vacio() {
  return (
    <div className="flex items-center justify-center gap-4 py-10">
      <Lucero expresion="pensativa" tamano={56} />
      <p className="text-sm text-tinta-suave">No hay datos con estos filtros.</p>
    </div>
  );
}
