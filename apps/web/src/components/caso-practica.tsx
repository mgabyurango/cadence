"use client";

import { useState } from "react";
import { Lucero } from "@/components/lucero";

export type Opcion = { id: number; texto: string; es_mejor: boolean; explicacion: string };
export type Caso = { id: number; titulo: string; situacion: string; canal: string | null; referencia_manual: string | null; opciones: Opcion[] };

export function CasoPractica({ caso }: { caso: Caso }) {
  const [elegida, setElegida] = useState<number | null>(null);
  const opcion = caso.opciones.find((o) => o.id === elegida);

  return (
    <article className="rounded-2xl border bg-white p-5">
      <p className="text-xs uppercase tracking-wide text-amber-700">{caso.canal}</p>
      <h2 className="mt-1 text-lg font-semibold">{caso.titulo}</h2>
      <p className="mt-2 text-zinc-700">{caso.situacion}</p>
      <div className="mt-4 space-y-2">
        {caso.opciones.map((o) => (
          <button
            key={o.id}
            disabled={elegida !== null}
            onClick={() => setElegida(o.id)}
            className={`block w-full rounded-lg border p-3 text-left text-sm ${
              elegida === null ? "hover:border-amber-400" : o.es_mejor ? "border-green-500 bg-green-50" : o.id === elegida ? "border-red-400 bg-red-50" : "opacity-60"
            }`}
          >
            {o.texto}
          </button>
        ))}
      </div>
      {opcion && (
        <div className="mt-4 flex items-start gap-3 rounded-lg bg-amber-50 p-3 text-sm">
          <Lucero expresion={opcion.es_mejor ? "celebrando" : "pensativa"} tamano={56} className="shrink-0" />
          <div>
            <p className="font-medium">{opcion.es_mejor ? "¡Bien! +10 Luces ⭐" : "Casi. Mira por qué:"}</p>
            <p className="mt-1">{opcion.explicacion}</p>
            {caso.referencia_manual && <p className="mt-2 text-xs text-zinc-500">{caso.referencia_manual}</p>}
          </div>
        </div>
      )}
    </article>
  );
}
