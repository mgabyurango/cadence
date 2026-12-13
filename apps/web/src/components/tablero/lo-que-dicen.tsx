"use client";

// "Lo que dicen los servidores": comentarios del feedback de las sesiones, agrupados por la IA en temas y
// acciones para el diseño de las próximas clases (POST /api/feedback/analisis → ai-service).

import { useCallback, useEffect, useState } from "react";
import type { Accion, Analisis, CursoFeedback } from "@/lib/feedback";
import { fechaCorta, numero } from "@/lib/formato";
import { leerJson } from "../informe/leer-json";
import { BarrasH } from "./graficos";
import { T } from "./tema";
import { Lucero } from "@/components/lucero";

const MIN_COMENTARIOS = 10;

const PRIORIDAD: Record<Accion["prioridad"], { texto: string; clase: string }> = {
  alta: { texto: "Prioridad alta", clase: "bg-ladrillo text-white" },
  media: { texto: "Prioridad media", clase: "bg-lucero text-tinta" },
  baja: { texto: "Prioridad baja", clase: "bg-arena text-tinta" },
};

const PASOS = ["Juntando los comentarios…", "Lucero está leyendo…", "Agrupando en temas…", "Pensando acciones…"];

export function LoQueDicen({ anio }: { anio: number }) {
  const [cursos, setCursos] = useState<CursoFeedback[] | null>(null);
  const [sel, setSel] = useState<number | null>(null);
  const [cargando, setCargando] = useState(false);
  const [paso, setPaso] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    fetch(`/api/feedback/analisis?anio=${anio}`)
      .then((r) => leerJson<CursoFeedback[]>(r).then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (!vivo) return;
        if (!ok || !Array.isArray(d)) { setError((d as { error?: string }).error ?? "No se pudieron leer los comentarios."); setCursos([]); return; }
        const lista = d as CursoFeedback[];
        setCursos(lista);
        // empieza en el primer curso que ya tenga análisis, o en el de más comentarios
        setSel((lista.find((c) => c.analisis) ?? lista[0])?.curso_id ?? null);
      })
      .catch(() => vivo && (setError("No se pudieron leer los comentarios."), setCursos([])));
    return () => { vivo = false; };
  }, [anio]);

  useEffect(() => {
    if (!cargando) return;
    const t = setInterval(() => setPaso((p) => Math.min(p + 1, PASOS.length - 1)), 4000);
    return () => clearInterval(t);
  }, [cargando]);

  const analizar = useCallback(async () => {
    if (sel === null) return;
    setCargando(true); setPaso(0); setError(null);
    try {
      const r = await fetch("/api/feedback/analisis", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cursoId: sel, anio }),
      });
      const d = await leerJson<Analisis>(r);
      if (!r.ok || !d.resultado) throw new Error(d.error ?? "No se pudo analizar.");
      setCursos((cs) => cs?.map((c) => (c.curso_id === sel ? { ...c, analisis: d as Analisis } : c)) ?? cs);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo analizar.");
    } finally {
      setCargando(false);
    }
  }, [sel, anio]);

  if (cursos === null)
    return (
      <div className="flex items-center justify-center gap-4 py-8">
        <Lucero expresion="pensativa" tamano={56} className="motion-safe:animate-pulse" />
        <p className="text-sm text-tinta-suave">Cargando comentarios…</p>
      </div>
    );
  if (!cursos.length)
    return (
      <div className="flex items-center justify-center gap-4 py-8">
        <Lucero expresion={error ? "confundida" : "pensativa"} tamano={56} />
        <p className="text-sm text-tinta-suave">{error ?? `No hay comentarios de sesiones en ${anio}.`}</p>
      </div>
    );

  const c = cursos.find((x) => x.curso_id === sel) ?? cursos[0];
  const a = c.analisis;
  const pocos = c.n_comentarios < MIN_COMENTARIOS;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,18rem)_1fr]">
      {/* Cursos */}
      <div>
        <label htmlFor="curso-feedback" className="text-xs font-bold tracking-wider text-tinta-suave uppercase">Temática</label>
        <select id="curso-feedback" value={c.curso_id} onChange={(e) => { setSel(Number(e.target.value)); setError(null); }}
          className="mt-1 w-full rounded-lg border border-linea bg-white px-3 py-2 text-sm lg:hidden">
          {cursos.map((x) => <option key={x.curso_id} value={x.curso_id}>{x.curso} ({x.n_comentarios})</option>)}
        </select>
        <ul className="mt-1 hidden max-h-[28rem] space-y-0.5 overflow-auto lg:block">
          {cursos.map((x) => (
            <li key={x.curso_id}>
              <button type="button" onClick={() => { setSel(x.curso_id); setError(null); }} aria-pressed={x.curso_id === c.curso_id}
                className={`w-full rounded-lg px-3 py-2 text-left text-sm transition ${x.curso_id === c.curso_id ? "bg-lucero-claro" : "hover:bg-arena"}`}>
                <span className="block font-bold leading-snug">{x.curso}</span>
                <span className="text-xs text-tinta-suave">
                  {numero(x.n_comentarios)} comentarios · {numero(x.n_sesiones)} sesiones{x.analisis ? " · ✓ analizado" : ""}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      {/* Análisis */}
      <div className="min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h4 className="font-display text-xl leading-tight font-semibold">{c.curso}</h4>
            <p className="text-sm text-tinta-suave">
              Ciclo {c.ciclo} · {numero(c.n_comentarios)} comentarios de {numero(c.n_sesiones)} sesiones
              {c.satisfaccion !== null && <> · satisfacción {numero(c.satisfaccion, 2)}/5</>}
              {a && <> · analizado el {fechaCorta(a.creado_en)} con {numero(a.n_comentarios)} comentarios</>}
            </p>
          </div>
          <button type="button" onClick={analizar} disabled={cargando || pocos}
            className="rounded-full bg-ladrillo px-4 py-2 font-display text-sm font-semibold text-white transition hover:bg-ladrillo-oscuro disabled:cursor-not-allowed disabled:opacity-50">
            {cargando ? PASOS[paso] : a ? "↻ Volver a analizar" : <><Lucero expresion="feliz" tamano={22} className="-my-1 mr-1 inline-block align-middle" />Analizar con Lucero</>}
          </button>
        </div>

        {error && <p role="alert" className="mt-3 rounded-2xl bg-ladrillo-claro p-3 text-sm text-ladrillo-oscuro">{error}</p>}
        {pocos && <p className="mt-3 text-sm text-tinta-suave">Con menos de {MIN_COMENTARIOS} comentarios no hay temas confiables.</p>}

        {!a && !pocos && !cargando && (
          <div className="mt-4 flex flex-col items-center gap-2 rounded-2xl bg-arena p-6 text-center text-sm text-tinta">
            <Lucero expresion="estudiando" tamano={72} />
            <p>Lucero lee lo que escribieron en <b>«¿qué mejorarías?»</b> y <b>«¿qué vas a aplicar?»</b>, lo agrupa en temas y
            propone acciones para las próximas sesiones. No ve nombres.</p>
          </div>
        )}
        {cargando && !a && (
          <div className="mt-4 flex h-40 items-center justify-center rounded-2xl bg-arena">
            <Lucero expresion="concentrada" tamano={88} className="motion-safe:animate-pulse" />
          </div>
        )}

        {a && (
          <div className={`mt-4 grid gap-5 xl:grid-cols-2 ${cargando ? "opacity-50" : ""}`}>
            <section>
              <h5 className="font-display text-base font-semibold">Temas que más se repiten</h5>
              <p className="mb-1 text-xs text-tinta-suave">Comentarios por tema, contados por la IA: tómalos como aproximados.</p>
              <BarrasH anchoEtiqueta="58%" items={a.resultado.temas.map((t, i) => ({
                clave: i, etiqueta: t.tema, valor: t.frecuencia, texto: `≈ ${numero(t.frecuencia)}`, color: i === 0 ? T.rojo : T.grisDato,
                tip: <><b>{t.tema}</b><br />≈ {numero(t.frecuencia)} de {numero(a.n_comentarios)} comentarios<br />«{t.ejemplo}»</>,
              }))} />
              <ul className="mt-3 space-y-2">
                {a.resultado.temas.slice(0, 3).map((t, i) => (
                  <li key={i} className="border-l-[3px] border-lucero pl-3 text-sm italic text-tinta-suave">«{t.ejemplo}»</li>
                ))}
              </ul>
            </section>
            <section>
              <div className="mb-2 flex items-center gap-2"><Lucero expresion="motivada" tamano={32} /><h5 className="font-display text-base font-semibold">Qué hacer en las próximas sesiones</h5></div>
              <ol className="space-y-2.5">
                {a.resultado.acciones_sugeridas.map((x, i) => (
                  <li key={i} className="border-t border-linea pt-2.5">
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${PRIORIDAD[x.prioridad].clase}`}>{PRIORIDAD[x.prioridad].texto}</span>
                    <p className="mt-1.5 text-sm font-bold leading-snug">{x.accion}</p>
                    <p className="mt-0.5 text-xs text-tinta-suave">{x.justificacion}</p>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
