"use client";

// Meta vs. real de los indicadores del reto (analytics.indicadores, db/007_indicadores.sql).
// Cada fila: gráfico de bala (barra = real, línea punteada cerro = meta, marca tinta suave = línea base),
// estado con ícono + texto y de dónde sale el número.

import type { MetaReto, Tendencias } from "@/lib/tablero";
import { fmt, MESES, T } from "./tema";
import { useTip } from "./tip";

const esPct = (m: MetaReto) => m.unidad === "%";

export function valorConUnidad(v: number | null, m: MetaReto): string {
  if (v === null) return "—";
  if (esPct(m)) return `${fmt(v, 1)} %`;
  if (m.unidad === "casos") return fmt(v);
  return fmt(v, 2);
}

/** Cuánto falta para la meta, en palabras. */
export function brecha(m: MetaReto): string {
  if (m.valor === null) return "Sin datos todavía";
  if (m.meta === null) return m.cambio_pct === null ? "Sin meta" : `Cambio ${m.cambio_pct > 0 ? "+" : ""}${fmt(m.cambio_pct, 1)} % (fórmula del reto)`;
  if (m.cumple) return "Cumple la meta";
  const d = Math.abs(m.meta - m.valor);
  const u = esPct(m) ? " pts" : m.unidad === "casos" ? " casos" : "";
  const cuanto = esPct(m) || m.unidad !== "casos" ? fmt(d, 1) : fmt(d);
  return m.sentido === "subir" ? `Faltan ${cuanto}${u}` : `Falta bajar ${cuanto}${u}`;
}

function escala(m: MetaReto): [number, number] {
  if (m.unidad === "puntos (1–5)") return [1, 5];
  const max = Math.max(m.valor ?? 0, m.linea_base ?? 0, m.meta ?? 0);
  if (m.unidad === "casos") return [0, Math.max(10, max * 1.1)];
  const tope = Math.max(10, max * 1.25);
  return [0, tope > 80 ? 100 : Math.ceil(tope / 5) * 5];
}

function Bala({ m }: { m: MetaReto }) {
  const [a, b] = escala(m);
  const x = (v: number) => `${Math.min(100, Math.max(0, ((v - a) / (b - a)) * 100))}%`;
  return (
    <div className="relative h-4 w-full min-w-40" aria-hidden>
      <div className="absolute inset-y-1 left-0 right-0 rounded-full bg-arena" />
      {m.valor !== null && (
        <div className="absolute inset-y-1 left-0 rounded-full" style={{ width: x(m.valor), background: m.cumple ? T.estado.cumple : T.rojo }} />
      )}
      {m.linea_base !== null && (
        <div className="absolute inset-y-0 w-[3px] -translate-x-1/2 rounded-full bg-tinta-suave" style={{ left: x(m.linea_base) }} />
      )}
      {m.meta !== null && (
        <div className="absolute -inset-y-0.5 -translate-x-1/2 border-l-2 border-dashed border-cerro" style={{ left: x(m.meta) }} />
      )}
    </div>
  );
}

/** Línea mínima de la evolución mensual, con la meta punteada si cae en el rango. */
function Tendencia({ m, puntos }: { m: MetaReto; puntos: { mes: number; valor: number; n: number }[] | undefined }) {
  const { mostrar, ocultar } = useTip();
  if (!puntos || puntos.length < 2) return <span className="text-xs text-tinta-suave">{m.indicador === "recurrentes" ? "anual" : "—"}</span>;
  const W = 96, H = 28, P = 3;
  const vals = puntos.map((p) => p.valor);
  // rango mínimo para que un cambio chico no parezca una caída grande
  const minimo = m.unidad === "%" ? 5 : m.unidad === "casos" ? 10 : 0.5;
  let lo = Math.min(...vals, m.meta ?? Infinity), hi = Math.max(...vals, m.meta ?? -Infinity);
  if (hi - lo < minimo) { const c = (hi + lo) / 2; lo = c - minimo / 2; hi = c + minimo / 2; }
  const rango = hi - lo;
  const x = (i: number) => P + (i / (puntos.length - 1)) * (W - 2 * P);
  const y = (v: number) => H - P - ((v - lo) / rango) * (H - 2 * P);
  const ult = puntos[puntos.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={`Evolución de ${m.nombre}`}
      onMouseMove={(e) => { e.stopPropagation(); mostrar(e, <><b>{m.nombre}</b>{puntos.map((p) => <span key={p.mes}><br />{MESES[p.mes]}: {valorConUnidad(p.valor, m)}</span>)}</>); }}
      onMouseLeave={ocultar}>
      {m.meta !== null && <line x1={P} x2={W - P} y1={y(m.meta)} y2={y(m.meta)} stroke={T.meta} strokeDasharray="2 2" strokeWidth={1.5} />}
      <polyline points={puntos.map((p, i) => `${x(i)},${y(p.valor)}`).join(" ")} fill="none" stroke={T.rojo} strokeWidth={2} strokeLinejoin="round" />
      <circle cx={x(puntos.length - 1)} cy={y(ult.valor)} r={3} fill={T.rojo} />
    </svg>
  );
}

function EstadoMeta({ m }: { m: MetaReto }) {
  const tipo = m.valor === null || m.cumple === null ? "neutro" : m.cumple ? "cumple" : "falta";
  const color = tipo === "cumple" ? T.estado.cumple : tipo === "falta" ? T.estado.riesgo : T.base;
  const trazo = tipo === "cumple" ? T.superficie : T.tinta;
  const icono = tipo === "cumple" ? "M3 6.5l2 2L9 4" : tipo === "falta" ? "M6 3v3.5M6 8.6v.1" : "M3.5 6h5";
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-tinta">
      <svg viewBox="0 0 12 12" className="size-3.5 shrink-0" aria-hidden>
        <circle cx="6" cy="6" r="6" fill={color} />
        <path d={icono} fill="none" stroke={trazo} strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      {brecha(m)}
    </span>
  );
}

function Fuente({ f }: { f: MetaReto["fuente_valor"] }) {
  if (f === "simulado") return <span className="rounded-full border border-dashed border-tinta-suave px-2.5 py-0.5 text-[11px] font-bold text-tinta-suave">simulado</span>;
  if (f === "real") return <span className="rounded-full bg-cerro-claro px-2.5 py-0.5 text-[11px] font-bold text-cerro-oscuro">✓ real</span>;
  return <span className="text-[11px] text-tinta-suave">sin datos</span>;
}

export function TablaMetas({ metas, tendencias = {} }: { metas: MetaReto[]; tendencias?: Tendencias }) {
  const { mostrar, ocultar } = useTip();
  const cumplen = metas.filter((m) => m.cumple).length;
  const conMeta = metas.filter((m) => m.meta !== null).length;
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-tinta-suave">
        <span className="font-bold text-tinta">{cumplen} de {conMeta} metas cumplidas</span>
        <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2 w-5 rounded-full" style={{ background: T.rojo }} />Real</span>
        <span className="inline-flex items-center gap-1.5"><span className="inline-block h-3 border-l-2 border-dashed border-cerro" />Meta del piloto</span>
        <span className="inline-flex items-center gap-1.5"><span className="inline-block h-3 w-[3px] rounded-full bg-tinta-suave" />Línea base</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="text-left text-xs font-bold tracking-wider text-tinta-suave uppercase">
            <tr>
              <th className="py-2 pr-3 font-medium">Indicador</th>
              <th className="py-2 pr-3 text-right font-medium">Real</th>
              <th className="py-2 pr-3 font-medium">Por mes</th>
              <th className="py-2 pr-3 text-right font-medium">Meta</th>
              <th className="py-2 pr-3 text-right font-medium">Línea base</th>
              <th className="w-[26%] py-2 pr-3 font-medium">Avance</th>
              <th className="py-2 pr-3 font-medium">Estado</th>
              <th className="py-2 font-medium">Fuente</th>
            </tr>
          </thead>
          <tbody>
            {metas.map((m) => (
              <tr key={m.indicador} className="border-t border-linea hover:bg-lucero-claro"
                onMouseMove={(e) => mostrar(e, (
                  <>
                    <b>{m.nombre}</b><br />
                    {m.nota}<br />
                    {m.n !== null && <>n = {fmt(m.n)} · </>}periodo {m.periodo}<br />
                    Línea base: {m.fuente_base}
                    {m.sentido === "bajar" && <><br />Menos es mejor.</>}
                  </>
                ))}
                onMouseLeave={ocultar}>
                <td className="min-w-48 py-3 pr-3">
                  <p className="min-w-44 font-bold">{m.nombre}</p>
                  <p className="text-xs text-tinta-suave">{m.sentido === "bajar" ? "menos es mejor" : "más es mejor"}{m.n !== null ? ` · n = ${fmt(m.n)}` : ""}</p>
                </td>
                <td className="whitespace-nowrap py-3 pr-3 text-right font-display text-xl font-normal tabular-nums">{valorConUnidad(m.valor, m)}</td>
                <td className="py-3 pr-3"><Tendencia m={m} puntos={tendencias[m.indicador]} /></td>
                <td className="whitespace-nowrap py-3 pr-3 text-right tabular-nums">{m.meta === null ? "—" : `${m.sentido === "subir" ? "≥" : "≤"} ${valorConUnidad(m.meta, m)}`}</td>
                <td className="whitespace-nowrap py-3 pr-3 text-right tabular-nums text-tinta-suave">{m.linea_base === null ? m.fuente_base : valorConUnidad(m.linea_base, m)}</td>
                <td className="py-3 pr-3"><Bala m={m} /></td>
                <td className="py-3 pr-3"><EstadoMeta m={m} /></td>
                <td className="py-3"><Fuente f={m.fuente_valor} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Versión en texto plano para "Ver tabla" y exportar. */
export function filasMetas(metas: MetaReto[]): string[][] {
  return [
    ["Indicador", "Real", "Meta", "Línea base", "Estado", "Fuente"],
    ...metas.map((m) => [
      m.nombre,
      valorConUnidad(m.valor, m),
      m.meta === null ? "—" : valorConUnidad(m.meta, m),
      m.linea_base === null ? m.fuente_base : valorConUnidad(m.linea_base, m),
      brecha(m),
      m.fuente_valor,
    ]),
  ];
}
