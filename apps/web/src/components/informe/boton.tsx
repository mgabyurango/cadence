"use client";

// "Informe para la entidad": genera con IA, muestra, copia y envía a los enlaces.

import { useEffect, useState } from "react";
import type { Informe } from "@/lib/informes";
import { informeTexto } from "@/lib/informe-texto";
import { fechaLarga } from "@/lib/formato";
import { leerJson } from "./leer-json";
import { VistaInforme } from "./vista";
import { Lucero } from "@/components/lucero";

const PASOS = [
  "Revisando cuántas personas se han entrenado…",
  "Buscando los logros del equipo…",
  "Mirando quiénes están a un paso de certificarse…",
  "Comparando con el resto del Distrito…",
  "Escribiendo el informe con cariño…",
];

export function BotonInforme({
  entidadId,
  anio,
  inicial,
  destinatarios,
  puedeEnviar,
}: {
  entidadId: number;
  anio: number;
  inicial: Informe | null;
  destinatarios: { nombre: string; correo: string }[];
  puedeEnviar: boolean;
}) {
  const [informe, setInforme] = useState<Informe | null>(inicial);
  const [abierto, setAbierto] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [paso, setPaso] = useState(0);
  const [aviso, setAviso] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!cargando) return;
    const t = setInterval(() => setPaso((p) => (p + 1) % PASOS.length), 2500);
    return () => clearInterval(t);
  }, [cargando]);

  useEffect(() => {
    if (!abierto) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false);
    document.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, [abierto]);

  async function generar() {
    setCargando(true); setError(null); setAviso(null); setPaso(0); setAbierto(true);
    try {
      const res = await fetch("/api/informes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ entidadId, anio }) });
      const data = await leerJson<Informe>(res);
      if (!res.ok) throw new Error(data.error ?? "No se pudo generar");
      setInforme(data as Informe);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo generar");
    } finally {
      setCargando(false);
    }
  }

  async function enviar() {
    if (!informe) return;
    setError(null);
    const res = await fetch(`/api/informes/${informe.id}/envio`, { method: "POST" });
    const data = await leerJson<{ estado: "enviado" | "en_cola"; destinatarios: { correo: string }[] }>(res);
    if (!res.ok) return setError(data.error ?? "No se pudo enviar");
    setInforme({ ...informe, enviado_en: new Date().toISOString(), destinatarios: (data.destinatarios ?? []).map((d) => d.correo) });
    setAviso(data.estado === "enviado"
      ? `Enviado a ${data.destinatarios?.length ?? 0} enlace(s).`
      : `Quedó en cola para ${data.destinatarios?.length ?? 0} enlace(s): falta configurar el buzón de Microsoft 365 (GRAPH_MAIL_SENDER).`);
  }

  async function copiar(texto: string, que: string) {
    await navigator.clipboard.writeText(texto);
    setAviso(`${que} copiado.`);
  }

  const texto = informe ? informeTexto(informe.entidad, informe.anio, informe.contenido) : "";
  const mailto = informe
    ? `mailto:${destinatarios.map((d) => d.correo).join(",")}?subject=${encodeURIComponent(informe.contenido.asunto)}&body=${encodeURIComponent(texto)}`
    : "#";

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {informe && (
          <button type="button" onClick={() => setAbierto(true)} className="rounded-full border border-[#1E2235] bg-white px-4 py-2 text-sm font-semibold hover:bg-[#FFF0C7]">
            Ver último informe
          </button>
        )}
        {puedeEnviar && (
          <button type="button" onClick={generar} disabled={cargando}
            className="inline-flex items-center gap-2 rounded-full bg-[#C4472D] px-5 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-[#9C3520] disabled:opacity-60">
            <Lucero expresion="feliz" tamano={22} className="-my-1 mr-1 inline-block align-middle" />{informe ? "Nuevo informe" : "Informe para la entidad"}
          </button>
        )}
      </div>

      {abierto && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={() => !cargando && setAbierto(false)}>
          <div className="flex h-full w-full max-w-2xl flex-col bg-[#FAF6EE] shadow-2xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Informe para la entidad">
            <div className="flex items-center justify-between border-b border-[#E6E6E6] bg-white px-6 py-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#55586B]">Informe para la entidad</p>
                <p className="text-sm text-[#55586B]">
                  {informe?.enviado_en ? `Enviado el ${fechaLarga(informe.enviado_en)}` : informe ? `Borrador del ${fechaLarga(informe.creado_en)}` : ""}
                </p>
              </div>
              <button type="button" onClick={() => setAbierto(false)} disabled={cargando} className="rounded-full px-3 py-1 text-2xl leading-none hover:bg-[#FAF6EE]" aria-label="Cerrar">×</button>
            </div>

            <div className="flex-1 overflow-auto p-6">
              {cargando ? (
                <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
                  <Lucero expresion="concentrada" tamano={112} className="motion-safe:animate-pulse" />
                  <p className="text-lg font-semibold">{PASOS[paso]}</p>
                  <p className="text-sm text-[#55586B]">Lucero está leyendo los datos de la entidad. Tarda menos de un minuto.</p>
                </div>
              ) : error && !informe ? (
                <p className="rounded-xl bg-white p-4 text-sm text-[#C4472D]">{error}</p>
              ) : informe ? (
                <VistaInforme entidad={informe.entidad} anio={informe.anio} c={informe.contenido} simulado={informe.simulado} />
              ) : null}
            </div>

            {informe && !cargando && (
              <div className="space-y-3 border-t border-[#E6E6E6] bg-white px-6 py-4">
                {(aviso || error) && <p className={`text-sm ${error ? "text-[#C4472D]" : "text-[#006C10]"}`}>{error ?? aviso}</p>}
                <p className="text-xs text-[#55586B]">
                  Para: {destinatarios.length ? destinatarios.map((d) => `${d.nombre} <${d.correo}>`).join(", ") : "la entidad aún no tiene enlaces con correo"}
                </p>
                <div className="flex flex-wrap gap-2">
                  {puedeEnviar && (
                    <button type="button" onClick={enviar} disabled={!destinatarios.length}
                      className="rounded-full bg-[#1E2235] px-4 py-2 text-sm font-bold text-white hover:bg-black disabled:opacity-40">
                      {informe.enviado_en ? "Reenviar a enlaces" : `Enviar a enlaces (${destinatarios.length})`}
                    </button>
                  )}
                  <a href={mailto} className="rounded-full border border-[#E6E6E6] px-4 py-2 text-sm font-semibold hover:border-[#1E2235]">Abrir en mi correo</a>
                  <button type="button" onClick={() => copiar(texto, "Texto")} className="rounded-full border border-[#E6E6E6] px-4 py-2 text-sm font-semibold hover:border-[#1E2235]">Copiar texto</button>
                  <button type="button" onClick={() => copiar(informe.contenido.texto_whatsapp, "Mensaje de WhatsApp")} className="rounded-full border border-[#E6E6E6] px-4 py-2 text-sm font-semibold hover:border-[#1E2235]">Copiar para WhatsApp</button>
                  <a href={`/api/informes/${informe.id}/html?descargar`} className="rounded-full border border-[#E6E6E6] px-4 py-2 text-sm font-semibold hover:border-[#1E2235]">Descargar</a>
                  {puedeEnviar && (
                    <button type="button" onClick={generar} className="ml-auto rounded-full px-3 py-2 text-sm font-semibold text-[#C4472D] hover:underline">Volver a redactar</button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
