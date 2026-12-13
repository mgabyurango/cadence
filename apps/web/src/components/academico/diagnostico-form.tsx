"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Lucero } from "@/components/lucero";

type Opcion = { id: string; text: string };
type Pregunta = { id: string; family: string; text: string; options: Opcion[]; reflection: { id: string; text: string } };
type OpcionValor = { id: string; text: string; points: number | null };

export type DatosFormulario = {
  preguntas: Pregunta[];
  familias: { id: string; nombre: string }[];
  opcionesReflexion: OpcionValor[];
  preguntasMotivacion: string[];
  opcionesMotivacion: OpcionValor[];
  entidades: { id: number; nombre: string }[];
  roles: readonly { id: string; texto: string }[];
  canales: string[];
  frecuencias: string[];
  funciones: string[];
  modalidades: { id: string; texto: string }[];
  semilla: string; // para el orden aleatorio estable de las opciones
};

type Estado = {
  contexto: { A01: number | null; A02: string | null; A03: string[]; A04: string | null; A05: string[] };
  q: Record<string, string>;
  r: Record<string, number | null>;
  m: (number | null | undefined)[];
  intereses: string[];
  sinPreferenciaIntereses: boolean;
  modalidades: string[];
};

const PASOS = ["Tu trabajo", "Situaciones", "Cómo te ves", "Qué quieres fortalecer", "Motivación"];

/** Orden aleatorio pero estable por persona y pregunta (no cambia al recargar; se guarda el ID, no la posición). */
function barajar<T extends { id: string }>(xs: T[], semilla: string): T[] {
  const h = (s: string) => [...s].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) | 0, 7);
  return [...xs].sort((a, b) => h(semilla + a.id) - h(semilla + b.id));
}

export function DiagnosticoForm({ datos, inicial }: { datos: DatosFormulario; inicial: Partial<Estado> | null }) {
  const router = useRouter();
  const [paso, setPaso] = useState(0);
  const [e, setE] = useState<Estado>({
    contexto: { A01: null, A02: null, A03: [], A04: null, A05: [], ...(inicial?.contexto ?? {}) },
    q: inicial?.q ?? {},
    r: inicial?.r ?? {},
    // En el avance guardado null significa "sin responder": se pide de nuevo para no confundirlo con «Prefiero no responder».
    m: inicial?.m?.map((v) => (v === null ? undefined : v)) ?? [undefined, undefined, undefined, undefined, undefined],
    intereses: inicial?.intereses ?? [],
    sinPreferenciaIntereses: false,
    modalidades: inicial?.modalidades ?? [],
  });
  const [guardado, setGuardado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const primera = useRef(true);

  // Guarda el avance (con una pequeña espera) cada vez que cambia algo.
  useEffect(() => {
    if (primera.current) {
      primera.current = false;
      return;
    }
    const t = setTimeout(async () => {
      const res = await fetch("/api/academico/diagnostico", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo(e)) });
      setGuardado(res.ok ? "Avance guardado" : "No se pudo guardar el avance");
    }, 800);
    return () => clearTimeout(t);
  }, [e]);

  const opciones = useMemo(() => Object.fromEntries(datos.preguntas.map((p) => [p.id, barajar(p.options.filter((o) => o.id !== "U"), datos.semilla).concat(p.options.filter((o) => o.id === "U"))])), [datos]);

  const faltan = {
    0: !e.contexto.A02 || !e.contexto.A04 ? 1 : 0,
    1: datos.preguntas.filter((p) => !e.q[p.id]).length,
    2: datos.preguntas.filter((p) => !(p.reflection.id in e.r)).length,
    3: e.intereses.length === 0 && !e.sinPreferenciaIntereses ? 1 : 0,
    4: e.m.filter((v) => v === undefined).length,
  } as Record<number, number>;
  const total = 5 + datos.preguntas.length * 2 + 2 + datos.preguntasMotivacion.length;
  const respondidas =
    [e.contexto.A01, e.contexto.A02, e.contexto.A03.length || null, e.contexto.A04, e.contexto.A05.length || null].filter((v) => v !== null).length +
    Object.keys(e.q).length + Object.keys(e.r).length +
    (e.intereses.length || e.sinPreferenciaIntereses ? 1 : 0) + (e.modalidades.length ? 1 : 0) +
    e.m.filter((v) => v !== undefined).length;

  async function enviar() {
    setEnviando(true);
    setError(null);
    const res = await fetch("/api/academico/diagnostico", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo(e)) });
    const j = await res.json();
    setEnviando(false);
    if (!res.ok) return setError(j.error ?? "No se pudo enviar");
    router.push("/servidor/ruta");
    router.refresh();
  }

  const toggle = (xs: string[], x: string, max = 99) => (xs.includes(x) ? xs.filter((y) => y !== x) : xs.length < max ? [...xs, x] : xs);

  return (
    <div className="space-y-6">
      <ol className="grid grid-cols-5 gap-1.5">
        {PASOS.map((t, i) => (
          <li key={t}>
            <button onClick={() => setPaso(i)} className="flex w-full flex-col gap-2 text-left" aria-current={i === paso ? "step" : undefined}>
              <span className={`h-1 rounded-full ${i === paso ? "bg-ladrillo" : faltan[i] === 0 ? "bg-tinta" : "bg-linea"}`} />
              <span className={`text-xs leading-tight sm:text-sm ${i === paso ? "font-bold" : "text-tinta-suave"}`}>
                {i + 1}. {t} {faltan[i] === 0 && "✓"}
              </span>
            </button>
          </li>
        ))}
      </ol>
      <p className="text-sm text-tinta-suave">
        <span className="font-display text-lg text-tinta">{respondidas}</span> de {total} · {guardado ?? "Tu avance se guarda solo; puedes volver después."}
      </p>

      {paso === 0 && (
        <section className="space-y-5 border-t-[3px] border-tinta pt-5">
          <Campo titulo="A01 · ¿A qué entidad distrital perteneces?">
            <select className="w-full rounded-lg border border-linea bg-white p-3" value={e.contexto.A01 ?? ""} onChange={(ev) => setE({ ...e, contexto: { ...e.contexto, A01: ev.target.value ? Number(ev.target.value) : null } })}>
              <option value="">Selecciona…</option>
              {datos.entidades.map((x) => (
                <option key={x.id} value={x.id}>{x.nombre}</option>
              ))}
            </select>
          </Campo>
          <Campo titulo="A02 · ¿Cuál es tu rol principal?">
            <Chips opciones={datos.roles.map((r) => [r.id, r.texto])} sel={e.contexto.A02 ? [e.contexto.A02] : []} onClick={(id) => setE({ ...e, contexto: { ...e.contexto, A02: id } })} />
          </Campo>
          <Campo titulo="A03 · ¿Por qué canales atiendes? (varias)">
            <Chips opciones={datos.canales.map((c) => [c, c])} sel={e.contexto.A03} onClick={(c) => setE({ ...e, contexto: { ...e.contexto, A03: toggle(e.contexto.A03, c) } })} />
          </Campo>
          <Campo titulo="A04 · ¿Con qué frecuencia interactúas con la ciudadanía?">
            <Chips opciones={datos.frecuencias.map((c) => [c, c])} sel={e.contexto.A04 ? [e.contexto.A04] : []} onClick={(c) => setE({ ...e, contexto: { ...e.contexto, A04: c } })} />
          </Campo>
          <Campo titulo="A05 · ¿Cuáles son tus funciones? (varias)">
            <Chips opciones={datos.funciones.map((c) => [c, c])} sel={e.contexto.A05} onClick={(c) => setE({ ...e, contexto: { ...e.contexto, A05: toggle(e.contexto.A05, c) } })} />
          </Campo>
          <p className="text-xs text-tinta-suave">Este bloque no da puntos. Sirve para saber qué temas son más pertinentes para tu trabajo.</p>
        </section>
      )}

      {paso === 1 &&
        datos.preguntas.map((p, i) => (
          <section key={p.id} className="border-t-[3px] border-tinta pt-5">
            <p className="text-xs font-bold tracking-wider text-tinta-suave uppercase">Situación {i + 1} de {datos.preguntas.length}</p>
            <p className="mt-2 font-display text-xl leading-snug font-semibold">{p.text}</p>
            <div className="mt-3 space-y-2">
              {opciones[p.id].map((o) => (
                <button key={o.id} onClick={() => setE({ ...e, q: { ...e.q, [p.id]: o.id } })}
                  className={`block w-full rounded-2xl border-2 px-4 py-3.5 text-left text-[15px] leading-snug ${e.q[p.id] === o.id ? "border-ladrillo bg-lucero-claro" : "border-transparent bg-white hover:border-linea"} ${o.id === "U" ? "italic text-tinta-suave" : ""}`}>
                  {o.text}
                </button>
              ))}
            </div>
          </section>
        ))}

      {paso === 2 && (
        <section className="space-y-4 border-t-[3px] border-tinta pt-5">
          <p className="text-sm text-tinta-suave">Qué tan de acuerdo estás con cada frase sobre ti. No hay respuestas correctas.</p>
          {datos.preguntas.map((p) => (
            <div key={p.reflection.id} className="border-t border-linea pt-4 first:border-0 first:pt-0">
              <p className="mb-2 font-display text-lg font-semibold">{p.reflection.text}</p>
              <Chips small opciones={datos.opcionesReflexion.map((o) => [o.id, o.text])}
                sel={p.reflection.id in e.r ? [e.r[p.reflection.id] === null ? "NA" : String(e.r[p.reflection.id])] : []}
                onClick={(id) => setE({ ...e, r: { ...e.r, [p.reflection.id]: id === "NA" ? null : Number(id) } })} />
            </div>
          ))}
        </section>
      )}

      {paso === 3 && (
        <section className="space-y-5 border-t-[3px] border-tinta pt-5">
          <Campo titulo={`D01 · ¿Qué habilidades quieres fortalecer? (hasta 5) — ${e.intereses.length}/5`}>
            <Chips small opciones={datos.familias.map((f) => [f.id, f.nombre])} sel={e.intereses}
              onClick={(id) => setE({ ...e, sinPreferenciaIntereses: false, intereses: toggle(e.intereses, id, 5) })} />
            <label className="mt-2 flex items-center gap-2 text-sm">
              <input type="checkbox" checked={e.sinPreferenciaIntereses} onChange={(ev) => setE({ ...e, sinPreferenciaIntereses: ev.target.checked, intereses: ev.target.checked ? [] : e.intereses })} />
              Prefiero recomendaciones
            </label>
          </Campo>
          <Campo titulo="D02 · ¿Qué modalidades se ajustan a tu disponibilidad? (varias)">
            <Chips opciones={datos.modalidades.map((m) => [m.id, m.texto])} sel={e.modalidades} onClick={(id) => setE({ ...e, modalidades: toggle(e.modalidades, id) })} />
          </Campo>
          <p className="text-xs text-tinta-suave">Estas preguntas no puntúan: ordenan tus opciones.</p>
        </section>
      )}

      {paso === 4 && (
        <section className="space-y-4 border-t-[3px] border-tinta pt-5">
          <p className="text-sm text-tinta-suave">
            Estas respuestas son privadas: nadie de tu entidad ni tus jefes las ven. Puedes elegir «Prefiero no responder».
          </p>
          {datos.preguntasMotivacion.map((texto, i) => (
            <div key={texto} className="border-t border-linea pt-4 first:border-0 first:pt-0">
              <p className="mb-2 font-display text-lg font-semibold">{texto}</p>
              <Chips small opciones={datos.opcionesMotivacion.map((o) => [o.id, o.text])}
                sel={e.m[i] === undefined ? [] : [e.m[i] === null ? "NA" : String(e.m[i])]}
                onClick={(id) => setE({ ...e, m: e.m.map((v, j) => (j === i ? (id === "NA" ? null : Number(id)) : v)) })} />
            </div>
          ))}
        </section>
      )}

      <div className="flex items-center gap-3">
        {paso > 0 && <button onClick={() => setPaso(paso - 1)} className="rounded-full bg-arena px-5 py-3 font-display text-[15px] font-semibold hover:bg-linea">Atrás</button>}
        {paso < PASOS.length - 1 ? (
          <button onClick={() => setPaso(paso + 1)} className="rounded-full bg-ladrillo px-5 py-3 font-display text-[15px] font-semibold text-white hover:bg-ladrillo-oscuro">Siguiente →</button>
        ) : (
          <button disabled={enviando || Object.values(faltan).some((n) => n > 0)} onClick={enviar}
            className="rounded-full bg-ladrillo px-6 py-3 font-display text-[15px] font-semibold text-white hover:bg-ladrillo-oscuro disabled:opacity-40">
            {enviando ? "Calculando tu ruta…" : "Enviar y ver mi ruta"}
          </button>
        )}
        {Object.values(faltan).some((n) => n > 0) && paso === PASOS.length - 1 && (
          <span className="text-sm text-tinta-suave">Faltan respuestas en: {PASOS.filter((_, i) => faltan[i] > 0).join(", ")}</span>
        )}
      </div>
      {enviando && (
        <p className="flex items-center gap-3 text-sm"><Lucero expresion="concentrada" tamano={48} className="motion-safe:animate-pulse" /> Lucero está armando tu ruta…</p>
      )}
      {error && (
        <p className="flex items-center gap-3 rounded-2xl bg-white p-4 text-[15px]"><Lucero expresion="confundida" tamano={48} /> {error}</p>
      )}
    </div>
  );
}

function cuerpo(e: Estado) {
  return { contexto: e.contexto, q: e.q, r: e.r, m: e.m.map((v) => (v === undefined ? null : v)), intereses: e.intereses, modalidades: e.modalidades };
}

function Campo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 font-display text-lg font-semibold">{titulo}</p>
      {children}
    </div>
  );
}

function Chips({ opciones, sel, onClick, small }: { opciones: [string, string][]; sel: string[]; onClick: (id: string) => void; small?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      {opciones.map(([id, texto]) => (
        <button key={id} onClick={() => onClick(id)}
          className={`rounded-full border ${small ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-sm"} ${sel.includes(id) ? "border-ladrillo bg-ladrillo-claro font-bold text-ladrillo-oscuro" : "border-transparent bg-white hover:border-linea"}`}>
          {texto}
        </button>
      ))}
    </div>
  );
}
