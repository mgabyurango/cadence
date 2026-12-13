"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { fmt } from "@/components/tablero-ui";
import type { Estado } from "@/lib/tablero";

const ORDEN: { clave: Estado; nombre: string }[] = [
  { clave: "a_un_paso", nombre: "A un paso" },
  { clave: "listos", nombre: "Cumplen, sin diploma" },
  { clave: "una", nombre: "En curso" },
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
    <div className="mt-4 flex flex-wrap gap-2" role="tablist">
      <button role="tab" aria-selected={!estado} onClick={() => cambiar("estado", null)}
        className={`rounded-full px-3.5 py-1.5 text-sm font-bold ${!estado ? "bg-tinta text-white" : "bg-arena text-tinta hover:bg-linea"}`}>
        Todas
      </button>
      {ORDEN.map((o) => (
        <button key={o.clave} role="tab" aria-selected={estado === o.clave} onClick={() => cambiar("estado", o.clave)}
          className={`rounded-full px-3.5 py-1.5 text-sm font-bold ${estado === o.clave ? "bg-tinta text-white" : "bg-arena text-tinta hover:bg-linea"}`}>
          {o.nombre} <span className="font-normal opacity-70">{fmt(conteos[o.clave])}</span>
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
        className="w-56 rounded-lg border border-linea bg-white px-3 py-2 text-sm outline-none focus:border-tinta" />
    </form>
  );
}
