"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { fmt } from "@/components/tablero-ui";
import type { Estado } from "@/lib/tablero";

const ORDEN: { clave: Estado; nombre: string }[] = [
  { clave: "a_un_paso", nombre: "A un paso" },
  { clave: "listos", nombre: "Listos sin emitir" },
  { clave: "una", nombre: "Con 1 sesión" },
  { clave: "certificados", nombre: "Certificados" },
  { clave: "sin_iniciar", nombre: "Sin iniciar" },
];

function useCambioParam() {
  const router = useRouter();
  const ruta = usePathname();
  const actuales = useSearchParams();
  return (clave: string, valor: string | null) => {
    const p = new URLSearchParams(actuales.toString());
    if (valor) p.set(clave, valor);
    else p.delete(clave);
    router.push(`${ruta}?${p.toString()}`);
  };
}

export function FiltroEstado({ estado, conteos }: { estado: Estado | null; conteos: Record<Estado, number> }) {
  const cambiar = useCambioParam();
  return (
    <div className="mt-3 flex flex-wrap gap-2" role="tablist">
      <button role="tab" aria-selected={!estado} onClick={() => cambiar("estado", null)}
        className={`rounded-full border px-3 py-1.5 text-sm ${!estado ? "border-[#1D1D1B] bg-[#1D1D1B] text-white" : "border-[#E6E6E6] bg-white"}`}>
        Todas
      </button>
      {ORDEN.map((o) => (
        <button key={o.clave} role="tab" aria-selected={estado === o.clave} onClick={() => cambiar("estado", o.clave)}
          className={`rounded-full border px-3 py-1.5 text-sm ${estado === o.clave ? "border-[#1D1D1B] bg-[#1D1D1B] text-white" : "border-[#E6E6E6] bg-white"}`}>
          {o.nombre} <span className="opacity-70">{fmt(conteos[o.clave])}</span>
        </button>
      ))}
    </div>
  );
}

export function BuscarPersona({ q }: { q: string }) {
  const cambiar = useCambioParam();
  return (
    <form
      className="ml-auto"
      onSubmit={(e) => {
        e.preventDefault();
        cambiar("q", (new FormData(e.currentTarget).get("q") as string).trim() || null);
      }}
    >
      <input name="q" defaultValue={q} placeholder="Buscar por nombre…" aria-label="Buscar por nombre"
        className="w-56 rounded-lg border border-[#E6E6E6] px-3 py-2 text-sm" />
    </form>
  );
}
