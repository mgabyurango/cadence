"use client";

// Gráficos SVG sin dependencias. Reglas (skill dataviz): marcas delgadas, punta redondeada 4px,
// separación 2px, grilla tenue, un solo eje, tooltip al pasar el mouse y tabla equivalente aparte.

import { useState } from "react";
import { numero } from "@/lib/formato";

export const COLOR = {
  ink: "#1D1D1B",
  secundario: "#5F5F5F",
  grilla: "#E6E6E6",
  base: "#c2c2c2",
  superficie: "#ffffff",
  // categórica validada (light): presencial, virtual sincrónica, virtual asincrónica
  serie: ["#C8102E", "#E8A300", "#2E6DA4"],
  azul: "#C8102E",
  azulOscuro: "#8A0C20",
};

const fmt = (n: number) => numero(n);
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const fechaCorta = (iso: string) => {
  const [, m, d] = iso.split("-").map(Number);
  return `${d} ${MESES[m - 1]}`;
};

/** pct: posición horizontal del punto en % del ancho; se voltea a la izquierda cerca del borde. */
function Tooltip({ pct, children }: { pct: number; children: React.ReactNode }) {
  const izquierda = pct > 65;
  return (
    <div
      className="pointer-events-none absolute top-4 z-10 whitespace-nowrap rounded-md border border-[#E6E6E6] bg-white px-3 py-2 text-xs text-[#1D1D1B] shadow-md"
      style={izquierda ? { right: `calc(${100 - pct}% + 12px)` } : { left: `calc(${pct}% + 12px)` }}
    >
      {children}
    </div>
  );
}

function ejeY(max: number) {
  const paso = Math.pow(10, Math.floor(Math.log10(Math.max(max, 1))));
  const opciones = [1, 2, 5, 10].map((m) => m * paso);
  const p = opciones.find((o) => max / o <= 5) ?? paso * 10;
  const tope = Math.ceil(max / p) * p || p;
  const marcas: number[] = [];
  for (let v = 0; v <= tope; v += p) marcas.push(v);
  return { tope, marcas };
}

type Serie = { clave: string; nombre: string };

/** Barras apiladas por semana (asistencias por modalidad). */
export function BarrasApiladasSemana({
  datos,
  series,
}: {
  datos: ({ semana: string } & Record<string, number | string>)[];
  series: Serie[];
}) {
  const [activo, setActivo] = useState<number | null>(null);
  const W = 760, H = 240, M = { t: 12, r: 8, b: 28, l: 40 };
  const totales = datos.map((d) => series.reduce((s, x) => s + Number(d[x.clave] ?? 0), 0));
  const { tope, marcas } = ejeY(Math.max(0, ...totales));
  const iw = W - M.l - M.r, ih = H - M.t - M.b;
  const banda = iw / Math.max(datos.length, 1);
  const bw = Math.min(24, Math.max(3, banda - 2));
  const y = (v: number) => M.t + ih - (v / tope) * ih;
  const mesesVistos = new Set<string>();

  return (
    <div className="relative" onMouseLeave={() => setActivo(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Asistencias válidas por semana y modalidad">
        {marcas.map((m) => (
          <g key={m}>
            <line x1={M.l} x2={W - M.r} y1={y(m)} y2={y(m)} stroke={m === 0 ? COLOR.base : COLOR.grilla} strokeWidth={1} />
            <text x={M.l - 6} y={y(m) + 4} textAnchor="end" fontSize={11} fill={COLOR.secundario}>{fmt(m)}</text>
          </g>
        ))}
        {datos.map((d, i) => {
          const x = M.l + i * banda + (banda - bw) / 2;
          let acumulado = 0;
          const visibles = series.filter((s) => Number(d[s.clave] ?? 0) > 0);
          const mes = d.semana.slice(0, 7);
          const etiqueta = !mesesVistos.has(mes);
          mesesVistos.add(mes);
          return (
            <g key={d.semana} opacity={activo === null || activo === i ? 1 : 0.45}>
              {visibles.map((s, k) => {
                const v = Number(d[s.clave]);
                const y0 = y(acumulado), y1 = y(acumulado + v);
                acumulado += v;
                const h = Math.max(0, y0 - y1 - (k > 0 ? 2 : 0)); // 2px de superficie entre segmentos
                const arriba = k === visibles.length - 1;
                const r = arriba ? Math.min(4, bw / 2, h) : 0;
                const color = COLOR.serie[series.indexOf(s)];
                const yTop = y1;
                return (
                  <path
                    key={s.clave}
                    fill={color}
                    d={`M${x},${yTop + h} V${yTop + r} Q${x},${yTop} ${x + r},${yTop} H${x + bw - r} Q${x + bw},${yTop} ${x + bw},${yTop + r} V${yTop + h} Z`}
                  />
                );
              })}
              {etiqueta && (
                <text x={x} y={H - 8} fontSize={11} fill={COLOR.secundario}>{MESES[Number(mes.slice(5)) - 1]}</text>
              )}
              <rect
                x={M.l + i * banda}
                y={M.t}
                width={banda}
                height={ih}
                fill="transparent"
                onMouseEnter={() => setActivo(i)}
              />
            </g>
          );
        })}
      </svg>
      {activo !== null && datos[activo] && (
        <Tooltip pct={((M.l + activo * banda + banda / 2) / W) * 100}>
          <p className="font-semibold">Semana del {fechaCorta(datos[activo].semana)}</p>
          {series.map((s, k) => (
            <p key={s.clave} className="flex items-center gap-2">
              <span className="inline-block size-2.5 rounded-sm" style={{ background: COLOR.serie[k] }} />
              {s.nombre}: <span className="font-medium">{fmt(Number(datos[activo][s.clave] ?? 0))}</span>
            </p>
          ))}
          <p className="mt-1 border-t border-[#E6E6E6] pt-1">Total: <span className="font-medium">{fmt(totales[activo])}</span></p>
        </Tooltip>
      )}
    </div>
  );
}

/** Línea de certificados acumulados con la meta como referencia punteada. */
export function LineaMeta({ datos, meta }: { datos: { semana: string; certificados: number }[]; meta: number }) {
  const [activo, setActivo] = useState<number | null>(null);
  const W = 760, H = 240, M = { t: 16, r: 16, b: 28, l: 48 };
  const { tope, marcas } = ejeY(Math.max(meta * 1.08, ...datos.map((d) => d.certificados)));
  const iw = W - M.l - M.r, ih = H - M.t - M.b;
  const x = (i: number) => M.l + (datos.length <= 1 ? 0 : (i / (datos.length - 1)) * iw);
  const y = (v: number) => M.t + ih - (v / tope) * ih;
  const camino = datos.map((d, i) => `${i ? "L" : "M"}${x(i)},${y(d.certificados)}`).join(" ");
  const area = `${camino} L${x(datos.length - 1)},${y(0)} L${x(0)},${y(0)} Z`;
  const ultimo = datos[datos.length - 1];
  const mesesVistos = new Set<string>();

  return (
    <div
      className="relative"
      onMouseLeave={() => setActivo(null)}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const px = ((e.clientX - r.left) / r.width) * W;
        const i = Math.round(((px - M.l) / iw) * (datos.length - 1));
        setActivo(Math.max(0, Math.min(datos.length - 1, i)));
      }}
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Certificados acumulados frente a la meta">
        {marcas.map((m) => (
          <g key={m}>
            <line x1={M.l} x2={W - M.r} y1={y(m)} y2={y(m)} stroke={m === 0 ? COLOR.base : COLOR.grilla} />
            <text x={M.l - 6} y={y(m) + 4} textAnchor="end" fontSize={11} fill={COLOR.secundario}>{fmt(m)}</text>
          </g>
        ))}
        {datos.map((d, i) => {
          const mes = d.semana.slice(0, 7);
          if (mesesVistos.has(mes)) return null;
          mesesVistos.add(mes);
          return <text key={d.semana} x={x(i)} y={H - 8} fontSize={11} fill={COLOR.secundario}>{MESES[Number(mes.slice(5)) - 1]}</text>;
        })}
        <line x1={M.l} x2={W - M.r} y1={y(meta)} y2={y(meta)} stroke={COLOR.secundario} strokeWidth={1.5} strokeDasharray="6 4" />
        <text x={M.l + 6} y={y(meta) - 6} fontSize={11} fill={COLOR.secundario}>Meta 10 % por entidad · {fmt(meta)}</text>
        <path d={area} fill={COLOR.azul} opacity={0.1} />
        <path d={camino} fill="none" stroke={COLOR.azul} strokeWidth={2} strokeLinejoin="round" />
        {ultimo && (
          <>
            <circle cx={x(datos.length - 1)} cy={y(ultimo.certificados)} r={4} fill={COLOR.azul} stroke={COLOR.superficie} strokeWidth={2} />
            <text x={x(datos.length - 1) - 8} y={y(ultimo.certificados) - 10} textAnchor="end" fontSize={12} fontWeight={600} fill={COLOR.ink}>
              {fmt(ultimo.certificados)}
            </text>
          </>
        )}
        {activo !== null && datos[activo] && (
          <>
            <line x1={x(activo)} x2={x(activo)} y1={M.t} y2={y(0)} stroke={COLOR.base} />
            <circle cx={x(activo)} cy={y(datos[activo].certificados)} r={4} fill={COLOR.azul} stroke={COLOR.superficie} strokeWidth={2} />
          </>
        )}
      </svg>
      {activo !== null && datos[activo] && (
        <Tooltip pct={(x(activo) / W) * 100}>
          <p className="font-semibold">Semana del {fechaCorta(datos[activo].semana)}</p>
          <p>Certificados: <span className="font-medium">{fmt(datos[activo].certificados)}</span></p>
          <p className="text-[#5F5F5F]">{Math.round((100 * datos[activo].certificados) / Math.max(meta, 1))} % de la meta</p>
        </Tooltip>
      )}
    </div>
  );
}
