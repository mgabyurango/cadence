"use client";

// Boletín para todas las entidades: Lucero redacta, la Secretaría revisa (puede quitar reconocimientos) y envía.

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
    <div className="min-h-screen bg-[#F5F5F2] pb-24 text-[#1D1D1B]">
      <header className="border-b-[6px] border-[#C8102E] bg-[#FFCD00]">
        <div className="mx-auto flex max-w-6xl items-center gap-5 px-6 pb-7 pt-5">
          <Lucero expresion="emocionada" tamano={96} prioridad className="hidden shrink-0 sm:block" />
          <div>
            <Link href="/secretaria" className="text-sm font-medium text-[#1D1D1B]/70 hover:text-[#1D1D1B]">← Tablero</Link>
            <h1 className="mt-2 text-3xl font-black tracking-tight">Boletín para todas las entidades</h1>
            <p className="mt-1 max-w-2xl text-sm text-[#1D1D1B]/80">
              Lucero redacta el boletín con los datos de la plataforma: las sesiones que vienen con su enlace de inscripción y los
              reconocimientos a entidades, a quienes compartieron casos y a los compis del cuidado. Revísalo, quita a quien no quiera aparecer y envíalo.
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-6 py-8 lg:grid-cols-[1fr_340px]">
        <section aria-label="Boletín" className="min-w-0">
          {migracionPendiente && (
            <p role="alert" className="mb-4 rounded-xl border border-[#C8102E] bg-[#FFF5F6] p-3 text-sm">
              Falta aplicar la migración <code>db/010_boletin.sql</code> en la base.
            </p>
          )}
          {error && <p role="alert" className="mb-4 rounded-xl border border-[#C8102E] bg-[#FFF5F6] p-3 text-sm">{error}</p>}
          {aviso && <p role="status" className="mb-4 rounded-xl border border-[#006C10] bg-[#F0FAF1] p-3 text-sm text-[#006C10]">{aviso}</p>}

          {cargando ? (
            <div className="flex min-h-96 flex-col items-center justify-center gap-4 rounded-3xl bg-white p-10 text-center">
              <Lucero expresion="concentrada" tamano={120} className="motion-safe:animate-pulse" />
              <p className="text-lg font-semibold">{PASOS[paso]}</p>
              <p className="text-sm text-[#5F5F5F]">Tarda menos de un minuto.</p>
            </div>
          ) : b ? (
            <Vista b={b} quitar={enviado ? null : quitar} />
          ) : (
            <div className="flex min-h-96 flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-[#BDBDBD] bg-white p-10 text-center">
              <Lucero expresion="estudiando" tamano={110} />
              <p className="max-w-md text-[#5F5F5F]">Aún no hay boletín. Lucero lo arma en menos de un minuto con lo que pasó en las últimas semanas.</p>
            </div>
          )}
        </section>

        <aside className="space-y-4">
          <div className="rounded-3xl bg-white p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-[#5F5F5F]">{b ? (enviado ? "Enviado" : "Borrador") : "Nuevo boletín"}</p>
            {b && (
              <p className="mt-1 text-sm text-[#5F5F5F]">
                {enviado ? `Enviado el ${fechaHora(b.publicado_en!)}` : `Creado el ${fechaHora(b.creado_en)}`}
                {b.simulado && <span className="ml-2 rounded-full border border-dashed border-[#5F5F5F] px-2 py-0.5 text-xs">simulado</span>}
              </p>
            )}
            <div className="mt-4 flex flex-col gap-2">
              <button type="button" onClick={generar} disabled={cargando || enviando || migracionPendiente}
                className="inline-flex items-center justify-center gap-1 rounded-full bg-[#C8102E] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#8A0C20] disabled:opacity-60">
                <Lucero expresion="feliz" tamano={22} className="-my-1 mr-1 inline-block align-middle" />
                {b ? "Nuevo borrador" : "Redactar con Lucero"}
              </button>
              {b && !enviado && (
                <button type="button" onClick={enviar} disabled={cargando || enviando}
                  className="rounded-full bg-[#1D1D1B] px-5 py-2.5 text-sm font-bold text-white hover:bg-black disabled:opacity-60">
                  {enviando ? "Enviando…" : `Enviar a ${numero(entidades)} entidades`}
                </button>
              )}
              {b && (
                <button type="button" onClick={copiarWhatsapp} className="rounded-full border border-[#1D1D1B] bg-white px-5 py-2.5 text-sm font-semibold hover:bg-[#FFF6CC]">
                  Copiar texto de WhatsApp
                </button>
              )}
            </div>
            <p className="mt-3 text-xs text-[#5F5F5F]">
              Va por correo a {numero(correos)} enlaces de {numero(entidades)} entidades{correoReal ? "" : " (en cola: falta el buzón de Microsoft 365)"} y
              al canal de WhatsApp de la comunidad.
            </p>
          </div>

          {!b && <div className="rounded-3xl bg-white p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-[#5F5F5F]">Sesiones de los próximos 60 días</p>
            {proximas.length === 0 ? (
              <p className="mt-2 text-sm text-[#5F5F5F]">No hay sesiones programadas.</p>
            ) : (
              <ul className="mt-2 space-y-2 text-sm">
                {proximas.map((s) => (
                  <li key={s.id}>
                    <p className="font-semibold leading-tight">{s.curso}</p>
                    <p className="text-xs text-[#5F5F5F]">{lineaSesion(s)}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>}

          {b && (
            <details className="rounded-3xl bg-white p-5 text-sm">
              <summary className="cursor-pointer font-semibold">Vista de WhatsApp</summary>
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
    <article className="overflow-hidden rounded-3xl bg-white shadow-sm">
      <div className="flex items-center gap-4 border-b-[6px] border-[#C8102E] bg-[#FFCD00] px-7 py-6">
        <Lucero expresion="emocionada" tamano={72} className="shrink-0" />
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.15em]">Boletín · Cuidadores de la Confianza</p>
          <h2 className="mt-1 text-2xl font-black leading-tight">{c.titulo}</h2>
          <p className="mt-1 text-xs">Asunto del correo: {c.asunto}</p>
        </div>
      </div>
      <div className="space-y-7 px-7 py-6 leading-relaxed">
        <p>{c.introduccion}</p>

        {h.proximas_sesiones.length > 0 && (
          <section>
            <h3 className="text-lg font-bold">Próximas sesiones</h3>
            <p className="mt-1">{c.invitacion}</p>
            <ul className="mt-3 divide-y divide-[#E6E6E6]">
              {h.proximas_sesiones.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-semibold">{s.curso}</p>
                    <p className="text-sm text-[#5F5F5F]">{lineaSesion(s)}</p>
                  </div>
                  {s.inscripcion_url ? (
                    <a href={s.inscripcion_url} target="_blank" rel="noreferrer"
                      className="rounded-full bg-[#C8102E] px-4 py-1.5 text-sm font-semibold text-white hover:bg-[#8A0C20]"
                      aria-label={`Inscribirme a ${s.curso} (${MODALIDAD[s.modalidad] ?? s.modalidad})`}>
                      Inscribirme
                    </a>
                  ) : (
                    <span className="text-xs text-[#5F5F5F]">Sin enlace de inscripción</span>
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
            <section key={tipo}>
              <div className="flex items-center gap-2">
                <Lucero expresion={tipo === "entidades" ? "logro" : tipo === "personas" ? "celebrando" : "enamorada"} tamano={40} />
                <h3 className="text-lg font-bold">{titularReconocimiento(tipo)}</h3>
              </div>
              <ul className="mt-2 space-y-2">
                {rs.map((r) => (
                  <li key={r.ref} className="group flex items-start justify-between gap-3 rounded-xl px-3 py-2 hover:bg-[#FFF6CC]">
                    <p><b>{nombreDe(h, tipo, r.ref)}:</b> {r.motivo}</p>
                    {quitar && (
                      <button type="button" onClick={() => quitar(tipo, r.ref)}
                        className="shrink-0 rounded-full border border-[#BDBDBD] px-3 py-0.5 text-xs font-semibold hover:border-[#C8102E] hover:text-[#C8102E]"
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

        <section className="flex items-center gap-4 rounded-2xl border-l-[5px] border-[#FFCD00] bg-[#FFF6CC] px-5 py-4">
          <Lucero expresion="cafe" tamano={56} className="shrink-0" />
          <div>
            <p className="text-xs font-bold uppercase tracking-wider">El tip de Lucero</p>
            <p className="mt-1">{c.tip_lucero}</p>
          </div>
        </section>

        <p>{c.cierre}</p>
        <p className="text-sm text-[#5F5F5F]">Lucero y el equipo de Cuidadores de la Confianza · Secretaría General</p>
      </div>
    </article>
  );
}
