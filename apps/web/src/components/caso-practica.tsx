"use client";

import { useState } from "react";
import { Lucero } from "@/components/lucero";

export type Opcion = { id: number; texto: string; es_mejor: boolean; explicacion: string };
export type Caso = { id: number; titulo: string; situacion: string; canal: string | null; referencia_manual: string | null; opciones: Opcion[] };

/** Caso de la comunidad (opciones de sí o no). El color nunca es la única señal: cada resultado lleva texto (D-23). */
export function CasoPractica({ caso }: { caso: Caso }) {
  const [elegida, setElegida] = useState<number | null>(null);
  const opcion = caso.opciones.find((o) => o.id === elegida);

  return (
    <article className="space-y-4 border-t-[3px] border-tinta pt-4">
      {caso.canal && <p className="text-xs font-bold tracking-wider text-tinta-suave uppercase">{caso.canal}</p>}
      <h3 className="font-display text-xl font-semibold">{caso.titulo}</h3>
      <p className="text-[16px] leading-relaxed">{caso.situacion}</p>
      <div className="space-y-2">
        {caso.opciones.map((o) => {
          const resultado = elegida === null ? null : o.es_mejor ? "La mejor opción" : o.id === elegida ? "Tu respuesta" : null;
          return (
            <button
              key={o.id}
              disabled={elegida !== null}
              onClick={() => setElegida(o.id)}
              aria-pressed={o.id === elegida}
              className={`block w-full rounded-2xl border-2 px-4 py-3.5 text-left text-[15px] leading-snug ${
                elegida === null ? "border-transparent bg-white hover:border-linea" : o.es_mejor ? "border-cerro bg-cerro-claro" : o.id === elegida ? "border-ladrillo bg-lucero-claro" : "border-transparent bg-white opacity-60"
              }`}
            >
              {resultado && <span className="mr-2 text-xs font-bold tracking-wider uppercase">{resultado} ·</span>}
              {o.texto}
            </button>
          );
        })}
      </div>
      {opcion && (
        <div className="flex items-start gap-3 rounded-3xl bg-lucero-claro px-5 py-4 text-[15px]">
          <Lucero expresion={opcion.es_mejor ? "celebrando" : "pensativa"} tamano={56} className="shrink-0" />
          <div>
            <p className="font-display text-lg font-semibold">{opcion.es_mejor ? "¡Bien!" : "Casi. Mira por qué:"}</p>
            <p className="mt-1 leading-relaxed">{opcion.explicacion}</p>
            {caso.referencia_manual && <p className="mt-2 text-xs text-tinta-suave">Fuente: {caso.referencia_manual}</p>}
          </div>
        </div>
      )}
    </article>
  );
}
