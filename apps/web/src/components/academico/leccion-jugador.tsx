"use client";

import Link from "next/link";
import { useState } from "react";
import { Lucero } from "@/components/lucero";
import type { LeccionVista, PasoVista, Retro } from "@/lib/academico/leccion";

/**
 * Juega una lección paso a paso (D-21 a D-25):
 * - retroalimentación después de cada decisión, primero la consecuencia para el ciudadano;
 * - el color nunca es la única señal (cada resultado lleva texto);
 * - cada decisión se guarda; sin vidas ni tiempo límite; la barra nunca retrocede.
 */

const CANAL: Record<string, string> = { territorial: "En territorio", telefonico: "Por teléfono", presencial: "En ventanilla", virtual: "Canal virtual" };
const RESULTADO: Record<number, { titulo: string; clase: string }> = {
  3: { titulo: "La mejor actuación", clase: "bg-cerro-claro" },
  2: { titulo: "Razonable, se puede mejorar", clase: "bg-lucero-claro" },
  1: { titulo: "Hay una forma mejor", clase: "bg-arena" },
  0: { titulo: "Esta opción puede afectar a la persona", clase: "bg-ladrillo-claro" },
};
const LUGARES = ["En ventanilla", "Por teléfono", "En territorio", "Por chat o correo"];

const boton = "rounded-full bg-ladrillo px-6 py-3 font-display text-[15px] font-semibold text-white hover:bg-ladrillo-oscuro disabled:opacity-40";

export function LeccionJugador({ leccion }: { leccion: LeccionVista }) {
  const total = leccion.pasos.length;
  const inicial = leccion.progreso.completada ? 0 : Math.min(leccion.progreso.pasoActual, total - 1);
  const [actual, setActual] = useState(inicial);
  const [elegida, setElegida] = useState<number | null>(null);
  const [retro, setRetro] = useState<Retro | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completada, setCompletada] = useState(false);
  const [lugar, setLugar] = useState<string | null>(null);

  const paso = leccion.pasos[actual];

  async function enviar(cuerpo: object) {
    setOcupado(true);
    setError(null);
    try {
      const res = await fetch(`/api/academico/leccion/${encodeURIComponent(leccion.id)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(cuerpo),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "No se pudo guardar");
      return j;
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar. Intenta de nuevo.");
      return null;
    } finally {
      setOcupado(false);
    }
  }

  async function elegir(opcionId: number) {
    if (retro || ocupado) return;
    setElegida(opcionId);
    const r = (await enviar({ orden: paso.orden, opcionId })) as Retro | null;
    if (r) setRetro(r);
    else setElegida(null);
  }

  async function siguiente() {
    if (paso.tipo !== "decision") {
      const r = (await enviar({ orden: paso.orden })) as { completada: boolean } | null;
      if (!r) return;
      if (r.completada) return setCompletada(true);
    }
    setRetro(null);
    setElegida(null);
    setActual((a) => Math.min(a + 1, total - 1));
  }

  if (completada) {
    return (
      <section className="flex flex-col items-start gap-5 border-t-[3px] border-tinta pt-6">
        <Lucero expresion="celebrando" tamano={120} />
        <h2 className="text-3xl font-semibold">¡Terminaste «{leccion.titulo}»!</h2>
        <p className="text-[17px] leading-relaxed">
          Lo que practicaste vuelve mañana en tu repaso, en otra situación. Así se queda contigo.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/servidor/practica" className={boton}>Volver a la práctica</Link>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Barra de progreso: nunca retrocede */}
      <div className="space-y-2">
        <div className="flex gap-1.5" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={actual + 1} aria-label="Avance de la lección">
          {leccion.pasos.map((p, i) => (
            <span key={p.orden} className={`h-1.5 flex-1 rounded-full ${i < actual ? "bg-tinta" : i === actual ? "bg-ladrillo" : "bg-linea"}`} />
          ))}
        </div>
        <p className="text-sm text-tinta-suave">Paso {actual + 1} de {total} · Tu avance se guarda solo. Sin tiempo límite.</p>
      </div>

      <section className="space-y-5 border-t-[3px] border-tinta pt-5" aria-live="polite">
        <Paso paso={paso} elegida={elegida} retro={retro} ocupado={ocupado} onElegir={elegir} lugar={lugar} onLugar={setLugar} />
      </section>

      {error && (
        <p className="flex items-center gap-3 text-[15px]">
          <Lucero expresion="confundida" tamano={48} /> {error}
        </p>
      )}

      {(paso.tipo !== "decision" || retro) && (
        <button onClick={siguiente} disabled={ocupado} className={boton}>
          {paso.tipo === "inicio" ? "Empezar →" : paso.tipo === "cierre" ? "Terminar lección" : "Seguir →"}
        </button>
      )}
    </div>
  );
}

function Paso({ paso, elegida, retro, ocupado, onElegir, lugar, onLugar }: {
  paso: PasoVista; elegida: number | null; retro: Retro | null; ocupado: boolean;
  onElegir: (id: number) => void; lugar: string | null; onLugar: (l: string) => void;
}) {
  const c = paso.contenido as Record<string, string | string[] | undefined>;

  if (paso.tipo === "inicio") {
    return (
      <div className="flex flex-wrap items-center gap-5">
        <Lucero expresion="motivada" tamano={96} />
        <div className="max-w-xl space-y-2">
          <p className="font-display text-2xl font-semibold">{c.titulo}</p>
          <p className="text-[17px] leading-relaxed">{c.texto}</p>
        </div>
      </div>
    );
  }

  if (paso.tipo === "escena") {
    return (
      <div className="space-y-3">
        {c.nota && <p className="text-sm text-tinta-suave">{c.nota}</p>}
        <p className="text-xs font-bold tracking-wider text-tinta-suave uppercase">{c.personaje}</p>
        <p className="rounded-2xl bg-white px-5 py-4 font-display text-xl leading-snug">{c.texto}</p>
      </div>
    );
  }

  if (paso.tipo === "cierre") {
    const aprendiste = (c.aprendiste as string[] | undefined) ?? [];
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-4">
          <Lucero expresion="logro" tamano={80} />
          <p className="font-display text-2xl font-semibold">Aprendiste a…</p>
        </div>
        <ul className="space-y-2">
          {aprendiste.map((a) => (
            <li key={a} className="border-t border-linea pt-2 text-[16px]">{a}</li>
          ))}
        </ul>
        <div className="space-y-2">
          <p className="font-display text-lg font-semibold">{c.transferencia} <span className="text-sm font-normal text-tinta-suave">(opcional)</span></p>
          <div className="flex flex-wrap gap-2">
            {LUGARES.map((l) => (
              <button key={l} onClick={() => onLugar(l)} aria-pressed={lugar === l}
                className={`rounded-full px-4 py-2 text-sm font-bold ${lugar === l ? "bg-tinta text-white" : "bg-arena hover:bg-linea"}`}>
                {l}
              </button>
            ))}
          </div>
          {lugar && <p className="text-sm text-tinta-suave">Buena idea: la próxima vez que te pase {lugar.toLowerCase()}, acuérdate de esta clave.</p>}
        </div>
      </div>
    );
  }

  if (paso.tipo !== "decision") return null;
  const caso = paso.caso;
  const r = retro ? RESULTADO[retro.puntaje] : null;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {c.etiqueta && <span className="rounded-full bg-tinta px-3 py-1 text-xs font-bold text-white">{c.etiqueta}</span>}
        {caso.canal && <span className="rounded-full bg-arena px-3 py-1 text-xs font-bold">{CANAL[caso.canal] ?? caso.canal}</span>}
      </div>
      {c.intro && <p className="text-tinta-suave">{c.intro}</p>}
      <p className="text-[17px] leading-relaxed">{caso.situacion}</p>
      {caso.pregunta && <p className="font-display text-xl leading-snug font-semibold">{caso.pregunta}</p>}
      <div className="space-y-2">
        {caso.opciones.map((o) => {
          const es = elegida === o.id;
          return (
            <button key={o.id} onClick={() => onElegir(o.id)} disabled={!!retro || ocupado} aria-pressed={es}
              className={`block w-full rounded-2xl border-2 px-4 py-3.5 text-left text-[15px] leading-snug ${
                es ? "border-ladrillo bg-lucero-claro" : retro ? "border-transparent bg-white opacity-60" : "border-transparent bg-white hover:border-linea"
              }`}>
              {es && retro && <span className="mr-2 text-xs font-bold tracking-wider uppercase">Tu respuesta ·</span>}
              {o.texto}
            </button>
          );
        })}
      </div>

      {retro && r && (
        <div className={`space-y-3 rounded-3xl px-5 py-4 ${r.clase}`}>
          <div className="flex items-start gap-3">
            <Lucero expresion={retro.puntaje === 3 ? "celebrando" : "pensativa"} tamano={56} className="shrink-0" />
            <div className="space-y-2">
              {retro.consecuencia && (
                <p className="text-[16px] leading-relaxed"><span className="font-bold">Qué pasó: </span>{retro.consecuencia}</p>
              )}
              <p className="font-display text-lg font-semibold">{r.titulo}</p>
              <p className="text-[15px] leading-relaxed">{retro.explicacion}</p>
              {retro.mejor && <p className="text-[15px] leading-relaxed"><span className="font-bold">La mejor opción: </span>{retro.mejor}</p>}
              {retro.esGrave && <p className="text-sm">Esta idea volverá primero en tu repaso, en otra situación.</p>}
              {retro.referencia && <p className="text-xs text-tinta-suave">Fuente: {retro.referencia}</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
