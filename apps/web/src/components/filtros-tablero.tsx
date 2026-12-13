"use client";

// Fila de filtros que gobierna toda la página (se guarda en la URL para compartir la vista).

import { usePathname, useRouter, useSearchParams } from "next/navigation";

export function FiltrosTablero({
  anios,
  sectores,
  anio,
  sector,
  extra,
}: {
  anios: number[];
  sectores?: string[];
  anio: number;
  sector?: string | null;
  extra?: React.ReactNode;
}) {
  const router = useRouter();
  const ruta = usePathname();
  const actuales = useSearchParams();

  const cambiar = (clave: string, valor: string) => {
    const p = new URLSearchParams(actuales.toString());
    if (valor) p.set(clave, valor);
    else p.delete(clave);
    router.push(`${ruta}?${p.toString()}`);
  };

  const clase = "rounded-lg border border-[#e7e7e7] bg-white px-3 py-2 text-sm text-[#191919]";
  return (
    <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-[#e7e7e7] bg-white px-4 py-3">
      <label className="flex items-center gap-2 text-sm text-[#666666]">
        Año
        <select className={clase} value={anio} onChange={(e) => cambiar("anio", e.target.value)}>
          {anios.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
      </label>
      {sectores && (
        <label className="flex items-center gap-2 text-sm text-[#666666]">
          Sector
          <select className={clase} value={sector ?? ""} onChange={(e) => cambiar("sector", e.target.value)}>
            <option value="">Todos</option>
            {sectores.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
      )}
      {extra}
    </div>
  );
}
