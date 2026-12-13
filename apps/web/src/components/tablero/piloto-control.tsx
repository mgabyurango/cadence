"use client";

// ¿Cambia la atención donde está Estela? Encuestas ciudadanas por mes: entidades piloto vs. control, con el
// efecto estimado por diferencias en diferencias y su intervalo de confianza (METRICAS.md §3.1).

import { useMemo, useState } from "react";
import { diferenciaEnDiferencias } from "@/lib/efecto";
import type { PilotoControl } from "@/lib/tablero";
import { LineasMes } from "./graficos";
import { fmt, MESES, pct, T } from "./tema";
import { Tarjeta } from "./tarjeta";

type Metrica = "nores" | "bajo";
const NOMBRE: Record<Metrica, string> = { nores: "% no resuelto", bajo: "% trato 1–3" };

export function PilotoVsControl({ datos }: { datos: PilotoControl }) {
  const [m, setM] = useState<Metrica>("nores");
  const mesArranque = datos.arranque ? Number(datos.arranque.slice(5, 7)) - 1 : null;

  const r = useMemo(() => {
    const meses = [...new Set(datos.filas.map((f) => f.mes))].sort((a, b) => a - b);
    const de = (g: "piloto" | "control", mes: number) => datos.filas.find((f) => f.grupo === g && f.mes === mes);
    const serie = (g: "piloto" | "control") => meses.map((mes) => { const f = de(g, mes); return f ? pct(f[m], f.n) : NaN; });
    const celda = (g: "piloto" | "control", despues: boolean) => {
      const fs = datos.filas.filter((f) => f.grupo === g && mesArranque !== null && (despues ? f.mes >= mesArranque : f.mes < mesArranque));
      return { n: fs.reduce((a, f) => a + f.n, 0), casos: fs.reduce((a, f) => a + f[m], 0) };
    };
    const efecto = mesArranque === null ? null
      : diferenciaEnDiferencias(celda("piloto", false), celda("piloto", true), celda("control", false), celda("control", true));
    return { meses, piloto: serie("piloto"), control: serie("control"), efecto, de };
  }, [datos, m, mesArranque]);

  const e = r.efecto;
  const tabla = [
    ["Mes", "Piloto: respuestas", `Piloto: ${NOMBRE[m]}`, "Control: respuestas", `Control: ${NOMBRE[m]}`],
    ...r.meses.map((mes) => {
      const p = r.de("piloto", mes), c = r.de("control", mes);
      return [MESES[mes], fmt(p?.n ?? 0), p ? `${fmt(pct(p[m], p.n), 1)} %` : "—", fmt(c?.n ?? 0), c ? `${fmt(pct(c[m], c.n), 1)} %` : "—"];
    }),
  ];

  return (
    <Tarjeta titulo="¿Cambia la atención donde está Estela? Piloto vs. control" real tabla={tabla}
      lectura={<>Encuestas ciudadanas reales por mes en las entidades con Estela (piloto) y en el resto (control). La línea punteada marca el arranque del piloto <b>simulado</b>: hoy la plataforma muestra cómo se leerá el efecto, no un resultado del programa.</>}>
      <div className="mb-3 flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Indicador">
        {(Object.keys(NOMBRE) as Metrica[]).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={m === k} onClick={() => setM(k)}
            className={`rounded-full border px-3 py-1 text-xs transition ${m === k ? "border-[#1E2235] bg-[#1E2235] text-white" : "border-[#E6E6E6] text-[#55586B] hover:border-[#1E2235]"}`}>
            {NOMBRE[k]}
          </button>
        ))}
        <span className="text-xs text-[#55586B]">Menos es mejor.</span>
      </div>
      <div className="grid gap-5 lg:grid-cols-[1fr_17rem]">
        <LineasMes meses={r.meses} sufijo=" %"
          marca={mesArranque !== null ? { mes: mesArranque, etiqueta: "arranque del piloto" } : undefined}
          series={[
            { nombre: "control", color: T.modalidad[2], valores: r.control },
            { nombre: "piloto", color: T.rojo, valores: r.piloto },
          ]} />
        <div className="rounded-2xl bg-[#FAF6EE] p-4 text-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#55586B]">Efecto estimado</p>
          {e ? (
            <>
              <p className="mt-1 text-3xl font-black tabular-nums">{e.efecto > 0 ? "+" : ""}{fmt(e.efecto, 1)} pts</p>
              <p className="text-xs text-[#55586B]">IC 95 %: {fmt(e.ic[0], 1)} a {fmt(e.ic[1], 1)} pts · {fmt(e.n)} respuestas</p>
              <p className="mt-2">
                {!e.significativo ? "No se distingue de cero: con estos datos no hay evidencia de cambio."
                  : e.efecto < 0 ? "El piloto mejoró más que el control." : "El piloto empeoró más que el control."}
              </p>
              <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs text-[#55586B]">
                <dt>Piloto</dt><dd className="tabular-nums">{fmt(e.piloto.antes, 1)} % → {fmt(e.piloto.despues, 1)} %</dd>
                <dt>Control</dt><dd className="tabular-nums">{fmt(e.control.antes, 1)} % → {fmt(e.control.despues, 1)} %</dd>
              </dl>
              <p className="mt-3 text-xs text-[#55586B]">Diferencias en diferencias: (después − antes) del piloto menos (después − antes) del control. Corrige la temporada (diciembre no se parece a septiembre).</p>
            </>
          ) : <p className="mt-1 text-[#55586B]">Faltan datos antes o después del arranque (mínimo 30 respuestas por grupo).</p>}
        </div>
      </div>
    </Tarjeta>
  );
}
