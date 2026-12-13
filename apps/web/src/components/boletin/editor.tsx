"use client";

// Boletín para todas las entidades: Lucero redacta, la Secretaría revisa (puede quitar reconocimientos) y envía.

import { EnviarWhatsapp } from "@/components/whatsapp";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Boletin } from "@/lib/boletin";
import {
  MODALIDAD, TIPOS, boletinWhatsapp, lineaSesion, nombreDe, reconocimientosDe, titularReconocimiento,
  type SesionBoletin, type TipoReconocimiento,
} from "@/lib/boletin-contenido";
import { fechaHora, numero } from "@/lib/formato";
import { Lucero } from "@/components/lucero";
import { leerJson } from "@/components/informe/leer-json";

const PASOS = [
  "Revisando las sesiones que vienen…",
  "Buscando las entidades que más avanzaron…",
  "Leyendo quiénes compartieron casos…",
  "Mirando a los compis del cuidado…",
  "Escribiendo el boletín con cariño…",
];

export function EditorBoletin({
  inicial, proximas, entidades, correos, correoReal, migracionPendiente,
}: {
  inicial: Boletin | null;
  proximas: SesionBoletin[];
  entidades: number;
  correos: number;
  correoReal: boolean;
  migracionPendiente: boolean;
}) {
  const [b, setB] = useState<Boletin | null>(inicial);
  const [cargando, setCargando] = useState(false);
  const [paso, setPaso] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!cargando) return;
    const t = setInterval(() => setPaso((p) => (p + 1) % PASOS.length), 2500);
    return () => clearInterval(t);
  }, [cargando]);

  async function generar() {
    setCargando(true); setError(null); setAviso(null); setPaso(0);
    try {
      const res = await fetch("/api/boletin", { method: "POST" });
      const data = await leerJson<Boletin>(res);
      if (!res.ok) throw new Error(data.error ?? "No se pudo generar");
      setB(data as Boletin);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo generar");
    } finally {
      setCargando(false);
    }
  }

  async function quitar(tipo: TipoReconocimiento, ref: string) {
    if (!b) return;
    setError(null);
    const res = await fetch(`/api/boletin/${b.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ quitar: { tipo, ref } }) });
    const data = await leerJson<Boletin>(res);
    if (!res.ok) return setError(data.error ?? "No se pudo quitar");
    setB(data as Boletin);
  }

  async function enviar() {
    if (!b || !confirm(`¿Enviar el boletín a los enlaces de ${entidades} entidades?`)) return;
    setEnviando(true); setError(null);
    try {
      const res = await fetch(`/api/boletin/${b.id}/envio`, { method: "POST" });
      const data = await leerJson<{ estado: "enviado" | "en_cola"; entidades: number; correos: number }>(res);
      if (!res.ok) throw new Error(data.error ?? "No se pudo enviar");
      setB({ ...b, publicado_en: new Date().toISOString() });
      setAviso(data.estado === "enviado"
        ? `Enviado a ${numero(data.correos)} enlaces de ${numero(data.entidades)} entidades.`
        : `Quedó en cola para ${numero(data.correos)} enlaces de ${numero(data.entidades)} entidades: falta configurar el buzón de Microsoft 365 (GRAPH_MAIL_SENDER). El texto de WhatsApp también quedó en cola.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo enviar");
    } finally {
      setEnviando(false);
    }
  }

  async function copiarWhatsapp() {
    if (!b) return;
    await navigator.clipboard.writeText(boletinWhatsapp(b.contenido, b.metricas));
    setAviso("Texto de WhatsApp copiado.");
  }

  const enviado = Boolean(b?.publicado_en);

  return (
    <div className="min-h-screen bg-papel pb-24 text-tinta">
      <header>
        <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-6 px-5 pt-8 sm:px-8">
          <div className="max-w-2xl space-y-3">
            <Link href="/secretaria" className="text-sm font-bold text-ladrillo hover:underline">← Tablero</Link>
            <p className="text-xs font-bold tracking-wider text-tinta-suave uppercase">Secretaría General</p>
            <h1 className="text-4xl leading-tight font-semibold sm:text-5xl">Boletín para todas las entidades</h1>
            <p className="text-[17px] leading-relaxed">
              Lucero redacta el boletín con los datos de la plataforma: las sesiones que vienen con su enlace de inscripción y los
              reconocimientos a entidades, a quienes compartieron casos y a los compis del cuidado. Revísalo, quita a quien no quiera aparecer y envíalo.
            </p>
          </div>
          <Lucero expresion="emocionada" tamano={120} prioridad className="hidden shrink-0 sm:block" />
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-10 px-5 py-10 sm:px-8 lg:grid-cols-[1fr_340px]">
        <section aria-label="Boletín" className="min-w-0">
          {migracionPendiente && (
            <p role="alert" className="mb-4 rounded-2xl bg-ladrillo-claro p-3 text-sm text-ladrillo-oscuro">
              Falta aplicar la migración <code>db/010_boletin.sql</code> en la base.
            </p>
          )}
          {error && <p role="alert" className="mb-4 rounded-2xl bg-ladrillo-claro p-3 text-sm text-ladrillo-oscuro">{error}</p>}
          {aviso && <p role="status" className="mb-4 rounded-2xl bg-cerro-claro p-3 text-sm text-cerro-oscuro">{aviso}</p>}

          {cargando ? (
            <div className="flex min-h-96 flex-col items-center justify-center gap-4 rounded-3xl bg-white p-10 text-center">
              <Lucero expresion="concentrada" tamano={120} className="motion-safe:animate-pulse" />
              <p className="font-display text-xl font-semibold">{PASOS[paso]}</p>
              <p className="text-sm text-tinta-suave">Tarda menos de un minuto.</p>
            </div>
          ) : b ? (
            <Vista b={b} quitar={enviado ? null : quitar} />
          ) : (
            <div className="flex min-h-96 flex-col items-center justify-center gap-3 rounded-3xl bg-arena p-10 text-center">
              <Lucero expresion="estudiando" tamano={110} />
              <p className="max-w-md text-tinta">Aún no hay boletín. Lucero lo arma en menos de un minuto con lo que pasó en las últimas semanas.</p>
            </div>
          )}
        </section>

        <aside className="space-y-4">
          <div className="border-t-[3px] border-tinta pt-3.5">
            <p className="text-xs font-bold tracking-wider text-tinta-suave uppercase">{b ? (enviado ? "Enviado" : "Borrador") : "Nuevo boletín"}</p>
            {b && (
              <p className="mt-1 text-sm text-tinta-suave">
                {enviado ? `Enviado el ${fechaHora(b.publicado_en!)}` : `Creado el ${fechaHora(b.creado_en)}`}
                {b.simulado && <span className="ml-2 rounded-full border border-dashed border-tinta-suave px-2.5 py-0.5 text-xs font-bold">simulado</span>}
              </p>
            )}
            <div className="mt-4 flex flex-col gap-2">
              <button type="button" onClick={generar} disabled={cargando || enviando || migracionPendiente}
                className="inline-flex items-center justify-center gap-1 rounded-full bg-arena px-5 py-2.5 font-display text-sm font-semibold text-tinta hover:bg-linea disabled:opacity-60">
                <Lucero expresion="feliz" tamano={22} className="-my-1 mr-1 inline-block align-middle" />
                {b ? "Nuevo borrador" : "Redactar con Lucero"}
              </button>
              {b && !enviado && (
                <button type="button" onClick={enviar} disabled={cargando || enviando}
                  className="rounded-full bg-ladrillo px-5 py-2.5 font-display text-sm font-semibold text-white hover:bg-ladrillo-oscuro disabled:opacity-60">
                  {enviando ? "Enviando…" : `Enviar a ${numero(entidades)} entidades`}
                </button>
              )}
              {b && <EnviarWhatsapp texto={boletinWhatsapp(b.contenido, b.metricas)} />}
              {b && (
                <button type="button" onClick={copiarWhatsapp} className="rounded-full bg-arena px-5 py-2.5 font-display text-sm font-semibold text-tinta hover:bg-linea">
                  Copiar texto de WhatsApp
                </button>
              )}
            </div>
            <p className="mt-3 text-xs text-tinta-suave">
              Va por correo a {numero(correos)} enlaces de {numero(entidades)} entidades{correoReal ? "" : " (en cola: falta el buzón de Microsoft 365)"} y
              al canal de WhatsApp de la comunidad.
            </p>
          </div>

          {!b && <div className="border-t-[3px] border-tinta pt-3.5">
            <p className="text-xs font-bold tracking-wider text-tinta-suave uppercase">Sesiones de los próximos 60 días</p>
            {proximas.length === 0 ? (
              <p className="mt-2 text-sm text-tinta-suave">No hay sesiones programadas.</p>
            ) : (
              <ul className="mt-2 space-y-2 text-sm">
                {proximas.map((s) => (
                  <li key={s.id}>
                    <p className="font-bold leading-tight">{s.curso}</p>
                    <p className="text-xs text-tinta-suave">{lineaSesion(s)}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>}

          {b && (
            <details className="border-t-[3px] border-tinta pt-3.5 text-sm">
              <summary className="cursor-pointer font-display font-semibold">Vista de WhatsApp</summary>
              <pre className="mt-3 whitespace-pre-wrap font-sans text-xs leading-relaxed">{boletinWhatsapp(b.contenido, b.metricas)}</pre>
            </details>
          )}
        </aside>
      </main>
    </div>
  );
}

function Vista({ b, quitar }: { b: Boletin; quitar: ((tipo: TipoReconocimiento, ref: string) => void) | null }) {
  const c = b.contenido;
  const h = b.metricas;
  return (
    <article className="overflow-hidden rounded-3xl bg-white">
      <div className="flex items-center gap-4 bg-lucero px-7 py-6">
        <Lucero expresion="emocionada" tamano={72} className="shrink-0" />
        <div>
          <p className="text-[11px] font-bold tracking-wider uppercase">Boletín · Cuidadores de la Confianza</p>
          <h2 className="mt-1 text-2xl leading-tight font-semibold">{c.titulo}</h2>
          <p className="mt-1 text-xs">Asunto del correo: {c.asunto}</p>
        </div>
      </div>
      <div className="space-y-7 px-7 py-6 leading-relaxed">
        <p>{c.introduccion}</p>

        {h.proximas_sesiones.length > 0 && (
          <section className="border-t-[3px] border-tinta pt-3.5">
            <h3 className="text-xl font-semibold">Próximas sesiones</h3>
            <p className="mt-1">{c.invitacion}</p>
            <ul className="mt-3 divide-y divide-linea">
              {h.proximas_sesiones.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-bold">{s.curso}</p>
                    <p className="text-sm text-tinta-suave">{lineaSesion(s)}</p>
                  </div>
                  {s.inscripcion_url ? (
                    <a href={s.inscripcion_url} target="_blank" rel="noreferrer"
                      className="rounded-full bg-ladrillo px-4 py-1.5 font-display text-sm font-semibold text-white hover:bg-ladrillo-oscuro"
                      aria-label={`Inscribirme a ${s.curso} (${MODALIDAD[s.modalidad] ?? s.modalidad})`}>
                      Inscribirme
                    </a>
                  ) : (
                    <span className="text-xs text-tinta-suave">Sin enlace de inscripción</span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {TIPOS.map((tipo) => {
          const rs = reconocimientosDe(c, tipo);
          if (!rs.length) return null;
          return (
            <section key={tipo} className="border-t-[3px] border-tinta pt-3.5">
              <div className="flex items-center gap-2">
                <Lucero expresion={tipo === "entidades" ? "logro" : tipo === "personas" ? "celebrando" : "enamorada"} tamano={40} />
                <h3 className="text-xl font-semibold">{titularReconocimiento(tipo)}</h3>
              </div>
              <ul className="mt-2 space-y-2">
                {rs.map((r) => (
                  <li key={r.ref} className="group flex items-start justify-between gap-3 rounded-2xl px-3 py-2 hover:bg-lucero-claro">
                    <p><b>{nombreDe(h, tipo, r.ref)}:</b> {r.motivo}</p>
                    {quitar && (
                      <button type="button" onClick={() => quitar(tipo, r.ref)}
                        className="shrink-0 rounded-full bg-arena px-3 py-0.5 text-xs font-bold hover:bg-ladrillo-claro hover:text-ladrillo-oscuro"
                        aria-label={`Quitar a ${nombreDe(h, tipo, r.ref)} del boletín`}>
                        Quitar
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}

        <section className="flex items-center gap-4 rounded-2xl bg-lucero-claro px-5 py-4">
          <Lucero expresion="cafe" tamano={56} className="shrink-0" />
          <div>
            <p className="text-xs font-bold uppercase tracking-wider">El tip de Lucero</p>
            <p className="mt-1">{c.tip_lucero}</p>
          </div>
        </section>

        <p>{c.cierre}</p>
        <p className="border-t border-linea pt-4 text-sm text-tinta-suave">Lucero y el equipo de Cuidadores de la Confianza · Secretaría General</p>
      </div>
    </article>
  );
}
