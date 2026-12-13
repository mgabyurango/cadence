"use client";

import { useEffect, useRef, useState } from "react";
import { fmt } from "./tema";

export type Opcion = { valor: number | string; texto: string; n?: number };

/** Desplegable de selección múltiple con búsqueda. */
export function MultiSelect({
  etiqueta,
  opciones,
  sel,
  onChange,
  buscar,
  ancho = "w-72",
}: {
  etiqueta: string;
  opciones: Opcion[];
  sel: (number | string)[];
  onChange: (v: (number | string)[]) => void;
  buscar?: boolean;
  ancho?: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const [q, setQ] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!abierto) return;
    const cerrar = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setAbierto(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setAbierto(false); };
    document.addEventListener("mousedown", cerrar);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", cerrar); document.removeEventListener("keydown", esc); };
  }, [abierto]);

  const visibles = opciones.filter((o) => !q || o.texto.toLowerCase().includes(q.toLowerCase()));
  const resumen = sel.length === 0 ? "Todos" : sel.length === 1 ? opciones.find((o) => o.valor === sel[0])?.texto ?? "1" : `${sel.length} seleccionados`;
  const alternar = (v: number | string) => onChange(sel.includes(v) ? sel.filter((x) => x !== v) : [...sel, v]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setAbierto((a) => !a)}
        aria-expanded={abierto}
        className={`flex max-w-56 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition ${sel.length ? "border-[#1E2235] bg-[#1E2235] text-white" : "border-[#D9D9D6] bg-white text-[#1E2235] hover:border-[#1E2235]"}`}
      >
        <span className={sel.length ? "text-white/70" : "text-[#55586B]"}>{etiqueta}:</span>
        <span className="truncate font-medium">{resumen}</span>
        <svg viewBox="0 0 10 10" className="size-2.5 shrink-0" aria-hidden><path d="M2 3.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
      </button>
      {abierto && (
        <div className={`absolute left-0 top-full z-40 mt-2 ${ancho} rounded-xl border border-[#E6E6E6] bg-white p-2 shadow-xl`}>
          {buscar && (
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar…"
              className="mb-2 w-full rounded-lg border border-[#E6E6E6] px-3 py-1.5 text-sm outline-none focus:border-[#1E2235]" />
          )}
          <ul className="max-h-72 overflow-auto">
            {visibles.map((o) => (
              <li key={o.valor}>
                <label className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-[#FFF0C7]">
                  <input type="checkbox" className="accent-[#C4472D]" checked={sel.includes(o.valor)} onChange={() => alternar(o.valor)} />
                  <span className="flex-1">{o.texto}</span>
                  {o.n !== undefined && <span className="tabular-nums text-xs text-[#55586B]">{fmt(o.n)}</span>}
                </label>
              </li>
            ))}
            {visibles.length === 0 && <li className="px-2 py-2 text-sm text-[#55586B]">Sin resultados</li>}
          </ul>
          {sel.length > 0 && (
            <button type="button" onClick={() => onChange([])} className="mt-1 w-full rounded-md px-2 py-1.5 text-left text-sm text-[#C4472D] hover:bg-[#FFF0C7]">
              Quitar selección
            </button>
          )}
        </div>
      )}
    </div>
  );
}
