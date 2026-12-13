"use client";

// Tarjeta de gráfico del tablero: título, lectura, etiqueta de datos (simulado / real) y "Ver tabla".

import { useState } from "react";

export function Tarjeta({ titulo, lectura, sim, real, tabla, children }: {
  titulo: string; lectura?: React.ReactNode; sim?: boolean; real?: boolean; tabla?: string[][]; children: React.ReactNode;
}) {
  const [verTabla, setVerTabla] = useState(false);
  return (
    <section className="rounded-3xl border border-[#E6E6E6] bg-white p-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-bold">{titulo}</h3>
          {lectura && <p className="mt-0.5 text-sm text-[#55586B]">{lectura}</p>}
        </div>
        <div className="flex items-center gap-2">
          {sim && <span className="rounded-full border border-dashed border-[#55586B] px-2 py-0.5 text-[11px] text-[#55586B]">simulado</span>}
          {real && <span className="rounded-full border border-[#006C10] px-2 py-0.5 text-[11px] font-medium text-[#006C10]">✓ datos reales</span>}
          {tabla && (
            <button type="button" onClick={() => setVerTabla((v) => !v)} className="rounded-full border border-[#E6E6E6] px-2.5 py-0.5 text-[11px] text-[#55586B] hover:border-[#1E2235] hover:text-[#1E2235]">
              {verTabla ? "Ver gráfico" : "Ver tabla"}
            </button>
          )}
        </div>
      </div>
      {verTabla && tabla ? (
        <div className="max-h-96 overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-white text-left text-xs text-[#55586B]">
              <tr>{tabla[0].map((c, i) => <th key={i} className={`py-1.5 pr-3 font-medium ${i ? "text-right" : ""}`}>{c}</th>)}</tr>
            </thead>
            <tbody>
              {tabla.slice(1).map((r, j) => (
                <tr key={j} className="border-t border-[#E6E6E6]">{r.map((c, i) => <td key={i} className={`py-1.5 pr-3 ${i ? "text-right tabular-nums" : ""}`}>{c}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : children}
    </section>
  );
}
