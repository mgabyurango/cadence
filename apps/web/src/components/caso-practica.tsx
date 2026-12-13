"use client";

import { useState } from "react";
import { Lucero } from "@/components/lucero";

export type Opcion = { id: number; texto: string; es_mejor: boolean; explicacion: string };
export type Caso = { id: number; titulo: string; situacion: string; canal: string | null; referencia_manual: string | null; opciones: Opcion[] };

/** Caso de la comunidad (opciones de sí o no). El color nunca es la única señal: cada resultado lleva texto (D-23). */
export function CasoPractica({ caso, onResponder }: { caso: Caso; onResponder?: (acerto: boolean) => void }) {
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
              onClick={() => { setElegida(o.id); onResponder?.(o.es_mejor); }}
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

/** La práctica del día: un caso a la vez; al responder aparece «Siguiente». */
export function PracticaDelDia({ casos }: { casos: Caso[] }) {
  const [actual, setActual] = useState(0);
  const [respondido, setRespondido] = useState(false);
  const [aciertos, setAciertos] = useState(0);
  const terminado = actual >= casos.length;

  if (terminado) {
    return (
      <div className="flex flex-wrap items-center gap-5 rounded-3xl bg-lucero-claro px-6 py-6">
        <Lucero expresion="celebrando" tamano={96} />
        <div className="min-w-[220px] flex-1 space-y-1">
          <p className="font-display text-2xl font-semibold">Terminaste la práctica de hoy</p>
          <p className="text-[15px]">
            Elegiste la mejor opción en {aciertos} de {casos.length} {casos.length === 1 ? "caso" : "casos"}. Mañana te espero con casos nuevos.
          </p>
        </div>
      </div>
    );
  }

  const ultimo = actual === casos.length - 1;
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3" aria-label={`Caso ${actual + 1} de ${casos.length}`}>
        <span className="font-display text-sm font-semibold">Caso {actual + 1} de {casos.length}</span>
        <div className="flex flex-1 gap-1" aria-hidden="true">
          {casos.map((c, i) => (
            <span key={c.id} className={`h-2 flex-1 rounded-full ${i < actual || (i === actual && respondido) ? "bg-ladrillo" : "bg-linea"}`} />
          ))}
        </div>
      </div>
      <CasoPractica
        key={casos[actual].id}
        caso={casos[actual]}
        onResponder={(acerto) => {
          setRespondido(true);
          if (acerto) setAciertos((n) => n + 1);
        }}
      />
      {respondido && (
        <div className="flex justify-end">
          <button
            onClick={() => { setActual((i) => i + 1); setRespondido(false); }}
            className="inline-flex items-center gap-3 rounded-full bg-ladrillo px-5 py-3 font-display text-[15px] font-semibold text-white hover:bg-ladrillo-oscuro"
          >
            {ultimo ? "Terminar" : "Siguiente"} <span aria-hidden="true">→</span>
          </button>
        </div>
      )}
    </div>
  );
}
