"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Lucero } from "@/components/lucero";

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
    <div className="space-y-5">
      <section className="rounded-2xl border border-[#E6E6E6] bg-white p-5">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-semibold">Cultivando Confianza</h2>
          <span className="text-sm text-[#55586B]">Meta: {d.meta} Unidades de Aprendizaje (UA)</span>
        </div>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-[#FAF6EE]">
          <div className="h-full bg-[#FFC233]" style={{ width: `${Math.min(100, (d.progreso.ua / d.meta) * 100)}%` }} />
        </div>
        <p className="mt-1 text-sm">
          <b>{d.progreso.ua}</b> de {d.meta} UA aprobadas en tu ruta{aceptada ? "" : ` · tu combinación suma ${uaElegidas} UA`}
        </p>
        {d.alertas.map((a) => (
          <p key={a} className="mt-2 rounded-lg bg-[#FFF0C7] p-2 text-xs">{a}</p>
        ))}
      </section>

      {d.experiencias.length > 0 && (
        <section className="rounded-2xl border border-[#E6E6E6] bg-white p-5">
          <h3 className="font-semibold">Experiencias para conectar con el servicio</h3>
          <p className="text-xs text-[#55586B]">Forman parte de tu ruta: escuchar a otras personas del servicio y reflexionar sobre ello.</p>
          <ul className="mt-2 space-y-2">
            {d.experiencias.map((x) => (
              <Fila key={x.id} nombre={x.nombre} detalle={`${FORMATO[x.formato] ?? x.formato} · ${x.ua} UA`} hecho={aprobadas.has(x.id)} puedeMarcar={aceptada && !ocupado}
                onMarcar={() => post("/api/academico/aprobaciones", { cursoId: x.id }, () => "Experiencia registrada")} />
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-2xl border border-[#E6E6E6] bg-white p-5">
        <h3 className="font-semibold">Tus objetivos</h3>
        <p className="text-xs text-[#55586B]">{aceptada ? "Tu ruta está aceptada." : "Elige un curso por objetivo. Te sugerimos el primero; puedes cambiarlo si suma las 12 UA."}</p>
        <ol className="mt-3 space-y-4">
          {d.objetivos.map((o, i) => (
            <li key={o.familia}>
              <p className="text-sm font-medium">
                {i + 1}. {o.nombreFamilia} <span className="text-xs font-normal text-[#55586B]">· {TIPO[o.tipo]}</span>
              </p>
              <ul className="mt-1 space-y-1">
                {o.alternativas.map((a) =>
                  aceptada ? (
                    eleccion[o.familia] === a.id && (
                      <Fila key={a.id} nombre={a.nombre} detalle={`${FORMATO[a.formato] ?? a.formato} · ${a.ua} UA${a.sintetico ? " · datos sintéticos" : ""}`} hecho={aprobadas.has(a.id)}
                        puedeMarcar={!ocupado && d.estado === "aceptada"} onMarcar={() => post("/api/academico/aprobaciones", { cursoId: a.id }, (j) => (j.puntos ? `+${j.puntos} Luces ⭐` : "Registrado"))} />
                    )
                  ) : (
                    <li key={a.id}>
                      <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#E6E6E6] p-2 text-sm">
                        <input type="radio" name={o.familia} checked={eleccion[o.familia] === a.id} onChange={() => setEleccion({ ...eleccion, [o.familia]: a.id })} />
                        {a.nombre}
                        <span className="ml-auto text-xs text-[#55586B]">{FORMATO[a.formato] ?? a.formato} · {a.ua} UA{a.sintetico ? " · sintético" : ""}</span>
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
            className="mt-4 rounded-full bg-[#C4472D] px-5 py-2 text-sm font-semibold text-white disabled:opacity-40">
            Aceptar mi ruta
          </button>
        )}
      </section>

      {d.estado === "aceptada" && (
        <section className="rounded-2xl border border-[#E6E6E6] bg-white p-5">
          {d.progreso.certificable ? (
            <button disabled={ocupado} onClick={() => post("/api/academico/ruta", { accion: "certificar" }, (j) => `¡Diploma Cultivando Confianza n.º ${j.numero}! Código ${j.codigo}`)}
              className="rounded-full bg-[#1E2235] px-5 py-2 text-sm font-semibold text-white">
              Recibir mi diploma
            </button>
          ) : (
            <p className="text-sm">Para tu diploma falta: {d.progreso.faltan.join(", ")}.</p>
          )}
        </section>
      )}
      {msg && (
        <p className="flex items-center gap-3 rounded-lg bg-[#FFF0C7] p-3 text-sm">
          <Lucero expresion={msg.startsWith("¡Diploma") ? "logro" : "celebrando"} tamano={48} /> {msg}
        </p>
      )}
      <p className="text-xs text-[#55586B]">«Marcar aprobado (demo)» registra la aprobación como simulada para probar el flujo. En producción la registra la evaluación del curso.</p>
    </div>
  );
}

function Fila({ nombre, detalle, hecho, puedeMarcar, onMarcar }: { nombre: string; detalle: string; hecho: boolean; puedeMarcar: boolean; onMarcar: () => void }) {
  return (
    <li className="flex flex-wrap items-center gap-2 rounded-lg border border-[#E6E6E6] p-2 text-sm">
      <span className={`size-5 rounded-full text-center text-xs leading-5 ${hecho ? "bg-[#1E2235] text-white" : "border border-[#E6E6E6]"}`}>{hecho ? "✓" : ""}</span>
      {nombre}
      <span className="text-xs text-[#55586B]">{detalle}</span>
      {!hecho && puedeMarcar && (
        <button onClick={onMarcar} className="ml-auto rounded-full border border-[#E6E6E6] px-3 py-1 text-xs">Marcar aprobado (demo)</button>
      )}
    </li>
  );
}
