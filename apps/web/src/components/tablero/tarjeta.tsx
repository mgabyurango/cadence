"use client";

// Bloque de gráfico del tablero (línea de 3 px arriba, sin caja): título, lectura, etiqueta de datos (simulado / real) y "Ver tabla".

import { useState } from "react";

export function Tarjeta({ titulo, lectura, sim, real, tabla, children }: {
  titulo: string; lectura?: React.ReactNode; sim?: boolean; real?: boolean; tabla?: string[][]; children: React.ReactNode;
}) {
  const [verTabla, setVerTabla] = useState(false);
  return (
    <section className="min-w-0 border-t-[3px] border-tinta pt-3.5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="text-xl font-semibold">{titulo}</h3>
          {lectura && <p className="mt-0.5 text-sm text-tinta-suave">{lectura}</p>}
        </div>
        <div className="flex items-center gap-2">
          {sim && <span className="rounded-full border border-dashed border-tinta-suave px-2.5 py-0.5 text-[11px] font-bold text-tinta-suave">simulado</span>}
          {real && <span className="rounded-full bg-cerro-claro px-2.5 py-0.5 text-[11px] font-bold text-cerro-oscuro">✓ datos reales</span>}
          {tabla && (
            <button type="button" onClick={() => setVerTabla((v) => !v)} className="rounded-full bg-arena px-3 py-0.5 text-[11px] font-bold text-tinta hover:bg-linea">
              {verTabla ? "Ver gráfico" : "Ver tabla"}
            </button>
          )}
        </div>
      </div>
      {verTabla && tabla ? (
        <div className="max-h-96 overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-papel text-left text-xs font-bold tracking-wider text-tinta-suave uppercase">
              <tr>{tabla[0].map((c, i) => <th key={i} className={`py-1.5 pr-3 font-medium ${i ? "text-right" : ""}`}>{c}</th>)}</tr>
            </thead>
            <tbody>
              {tabla.slice(1).map((r, j) => (
                <tr key={j} className="border-t border-linea">{r.map((c, i) => <td key={i} className={`py-1.5 pr-3 ${i ? "text-right tabular-nums" : ""}`}>{c}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : children}
    </section>
  );
}
