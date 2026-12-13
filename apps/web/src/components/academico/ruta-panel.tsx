"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Lucero } from "@/components/lucero";
import { Luz } from "@/components/marca/piezas";

type Alt = { id: string; ua: number; nombre: string; formato: string; sintetico: boolean };
type Objetivo = { familia: string; nombreFamilia: string; tipo: string; alternativas: Alt[]; sugerida: string };
type Experiencia = { id: string; nombre: string; formato: string; ua: number };

export type DatosRuta = {
  estado: string; // propuesta | aceptada | certificada
  estadoOferta: string;
  meta: number;
  objetivos: Objetivo[];
  experiencias: Experiencia[];
  eleccion: Record<string, string> | null;
  aprobadas: string[];
  progreso: { ua: number; certificable: boolean; faltan: string[] };
  alertas: string[];
};

const TIPO: Record<string, string> = { fortalecimiento: "Fortalecer", profundizacion: "Profundizar", sin_evidencia: "Sin evidencia suficiente" };
const FORMATO: Record<string, string> = { gamificada: "Gamificado", taller: "Taller experiencial", voz_experta: "Voz Experta", historia: "Historia que Inspira" };

export function RutaPanel({ d }: { d: DatosRuta }) {
  const router = useRouter();
  const [eleccion, setEleccion] = useState<Record<string, string>>(d.eleccion ?? Object.fromEntries(d.objetivos.map((o) => [o.familia, o.sugerida])));
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const aprobadas = new Set(d.aprobadas);
  const aceptada = d.estado !== "propuesta";

  const uaElegidas =
    d.experiencias.reduce((s, x) => s + x.ua, 0) +
    d.objetivos.reduce((s, o) => s + (o.alternativas.find((a) => a.id === eleccion[o.familia])?.ua ?? 0), 0);

  async function post(url: string, body: object, ok: (j: Record<string, unknown>) => string) {
    setOcupado(true);
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = await res.json();
    setOcupado(false);
    setMsg(res.ok ? ok(j) : j.error);
    router.refresh();
  }

  return (
    <div className="space-y-10">
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-bold tracking-wider text-cerro-oscuro uppercase">Programa 2 · lo que sigue</p>
            <h2 className="text-3xl font-semibold">Cultivando Confianza</h2>
          </div>
          <p className="font-display text-5xl leading-none">
            {d.progreso.ua} <span className="text-2xl">de {d.meta} UA</span>
          </p>
        </div>
        <div className="flex gap-1" role="img" aria-label={`${d.progreso.ua} de ${d.meta} unidades de aprendizaje`}>
          {Array.from({ length: d.meta }, (_, i) => (
            <span key={i} className={`h-4 flex-1 rounded-[100%_0_100%_0] ${i < d.progreso.ua ? "bg-cerro" : "border-2 border-dashed border-cerro"}`} />
          ))}
        </div>
        <p className="text-[15px]">
          Cada hoja es una Unidad de Aprendizaje (UA). Con {d.meta} recibes tu diploma.{aceptada ? "" : ` Tu combinación suma ${uaElegidas} UA.`}
        </p>
        {d.alertas.map((a) => (
          <p key={a} className="rounded-2xl bg-lucero-claro px-4 py-3 text-sm">{a}</p>
        ))}
      </section>

      {d.experiencias.length > 0 && (
        <section>
          <p className="border-t-[3px] border-tinta pt-3 text-xs font-bold tracking-wider text-tinta-suave uppercase">Experiencias para conectar con el servicio</p>
          <p className="mt-1 text-sm text-tinta-suave">Escuchar a otras personas del servicio y reflexionar sobre ello. Hacen parte de tu ruta.</p>
          <ul className="mt-2">
            {d.experiencias.map((x) => (
              <Fila key={x.id} nombre={x.nombre} detalle={`${FORMATO[x.formato] ?? x.formato} · ${x.ua} UA`} hecho={aprobadas.has(x.id)} puedeMarcar={aceptada && !ocupado}
                onMarcar={() => post("/api/academico/aprobaciones", { cursoId: x.id }, () => "Experiencia registrada")} />
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-6">
        <div className="space-y-1">
          <h3 className="text-2xl font-semibold">Tus objetivos</h3>
          <p className="text-[15px] text-tinta-suave">{aceptada ? "Tu ruta está aceptada." : "Elige un curso por objetivo. Te sugerimos el primero; puedes cambiarlo si suma las 12 UA."}</p>
        </div>
        <ol className="space-y-7">
          {d.objetivos.map((o, i) => (
            <li key={o.familia} className="border-t-[3px] border-tinta pt-3">
              <p className="text-xs font-bold tracking-wider text-tinta-suave uppercase">Objetivo {i + 1} · {TIPO[o.tipo]}</p>
              <p className="mt-1 font-display text-xl font-semibold">{o.nombreFamilia}</p>
              <ul className="mt-3 space-y-2">
                {o.alternativas.map((a) =>
                  aceptada ? (
                    eleccion[o.familia] === a.id && (
                      <Fila key={a.id} nombre={a.nombre} detalle={`${FORMATO[a.formato] ?? a.formato} · ${a.ua} UA${a.sintetico ? " · datos sintéticos" : ""}`} hecho={aprobadas.has(a.id)}
                        puedeMarcar={!ocupado && d.estado === "aceptada"} onMarcar={() => post("/api/academico/aprobaciones", { cursoId: a.id }, (j) => (j.puntos ? `+${j.puntos} Puntos de Confianza` : "Registrado"))} />
                    )
                  ) : (
                    <li key={a.id}>
                      <label className={`flex cursor-pointer flex-wrap items-center gap-3 rounded-2xl border-2 px-4 py-3 text-[15px] ${eleccion[o.familia] === a.id ? "border-ladrillo bg-lucero-claro" : "border-transparent bg-white hover:border-linea"}`}>
                        <input type="radio" className="accent-ladrillo" name={o.familia} checked={eleccion[o.familia] === a.id} onChange={() => setEleccion({ ...eleccion, [o.familia]: a.id })} />
                        <span className="font-semibold">{a.nombre}</span>
                        <span className="ml-auto text-sm text-tinta-suave">{FORMATO[a.formato] ?? a.formato}{a.sintetico ? " · sintético" : ""}</span>
                        <span className="rounded-full bg-cerro-claro px-2.5 py-0.5 text-xs font-bold text-cerro-oscuro">{a.ua} UA</span>
                      </label>
                    </li>
                  ),
                )}
              </ul>
            </li>
          ))}
        </ol>
        {!aceptada && (
          <button disabled={ocupado || uaElegidas < d.meta} onClick={() => post("/api/academico/ruta", { accion: "aceptar", eleccion }, () => "Ruta aceptada")}
            className="rounded-full bg-ladrillo px-6 py-3 font-display text-[15px] font-semibold text-white hover:bg-ladrillo-oscuro disabled:opacity-40">
            Aceptar mi ruta →
          </button>
        )}
      </section>

      {d.estado === "aceptada" && (
        <section className="flex flex-wrap items-center gap-4 rounded-3xl bg-cerro-claro px-6 py-5">
          <Lucero expresion={d.progreso.certificable ? "emocionada" : "motivada"} tamano={64} />
          {d.progreso.certificable ? (
            <button disabled={ocupado} onClick={() => post("/api/academico/ruta", { accion: "certificar" }, (j) => `¡Diploma Cultivando Confianza n.º ${j.numero}! Código ${j.codigo}`)}
              className="rounded-full bg-ladrillo px-6 py-3 font-display text-[15px] font-semibold text-white hover:bg-ladrillo-oscuro">
              Recibir mi diploma →
            </button>
          ) : (
            <p className="flex-1 text-[15px]"><b>Para tu diploma falta:</b> {d.progreso.faltan.join(", ")}.</p>
          )}
        </section>
      )}
      {msg && (
        <p className="flex items-center gap-3 text-[15px]">
          <Lucero expresion={msg.startsWith("¡Diploma") ? "logro" : "celebrando"} tamano={48} /> {msg} {msg.includes("Puntos de Confianza") && <Luz />}
        </p>
      )}
      <p className="text-xs text-tinta-suave">«Marcar aprobado (demo)» registra la aprobación como simulada para probar el flujo. En producción la registra la evaluación del curso.</p>
    </div>
  );
}

function Fila({ nombre, detalle, hecho, puedeMarcar, onMarcar }: { nombre: string; detalle: string; hecho: boolean; puedeMarcar: boolean; onMarcar: () => void }) {
  return (
    <li className="flex flex-wrap items-center gap-3 border-b border-linea py-3">
      <span aria-hidden="true" className={`h-4 w-8 shrink-0 rounded-[100%_0_100%_0] ${hecho ? "bg-cerro" : "border-2 border-dashed border-cerro"}`} />
      <span className="font-display text-lg font-semibold">{nombre}</span>
      <span className="text-sm text-tinta-suave">{detalle}</span>
      {hecho ? (
        <span className="ml-auto rounded-full bg-cerro-claro px-3 py-1 text-xs font-bold text-cerro-oscuro">Aprobado</span>
      ) : (
        puedeMarcar && <button onClick={onMarcar} className="ml-auto rounded-full bg-arena px-3.5 py-1.5 text-xs font-bold hover:bg-linea">Marcar aprobado (demo)</button>
      )}
    </li>
  );
}
