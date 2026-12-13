"use client";

// Redactar y enviar informes a varias entidades a la vez.

import Link from "next/link";
import { useMemo, useState } from "react";
import type { EstadoMeta } from "@/lib/diagnostico";
import type { Informe } from "@/lib/informes";
import { fechaCorta, numero } from "@/lib/formato";
import { Estado } from "@/components/tablero/panel";
import { leerJson } from "./leer-json";
import { VistaInforme } from "./vista";
import { Lucero } from "@/components/lucero";

export type FilaInforme = {
  id: number;
  nombre: string;
  sector: string;
  pct: number;
  estado: EstadoMeta;
  enlaces: number;
  informe: Informe | null;
};

type Progreso = "esperando" | "redactando" | "listo" | "enviando" | "enviado" | "en_cola" | "error";
const CONCURRENCIA = 3;

export function EnvioMasivo({ anio, filas, correoReal, migracionPendiente }: { anio: number; filas: FilaInforme[]; correoReal: boolean; migracionPendiente?: boolean }) {
  const [informes, setInformes] = useState<Map<number, Informe | null>>(() => new Map(filas.map((f) => [f.id, f.informe])));
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [q, setQ] = useState("");
  const [prog, setProg] = useState<Map<number, { estado: Progreso; error?: string }>>(new Map());
  const [ocupado, setOcupado] = useState(false);
  const [viendo, setViendo] = useState<number | null>(null);

  const visibles = useMemo(
    () => filas.filter((f) => !q || f.nombre.toLowerCase().includes(q.toLowerCase()) || f.sector.toLowerCase().includes(q.toLowerCase())),
    [filas, q],
  );
  const elegir = (pred: (f: FilaInforme) => boolean) => setSel(new Set(filas.filter(pred).map((f) => f.id)));
  const marcar = (id: number, estado: Progreso, error?: string) => setProg((m) => new Map(m).set(id, { estado, error }));

  async function enLotes(ids: number[], tarea: (id: number) => Promise<void>) {
    setOcupado(true);
    const cola = [...ids];
    await Promise.all(Array.from({ length: CONCURRENCIA }, async () => {
      while (cola.length) await tarea(cola.shift()!);
    }));
    setOcupado(false);
  }

  const redactar = () => {
    const ids = [...sel];
    ids.forEach((id) => marcar(id, "esperando"));
    return enLotes(ids, async (id) => {
      marcar(id, "redactando");
      try {
        const res = await fetch("/api/informes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ entidadId: id, anio }) });
        const data = await leerJson<Informe>(res);
        if (!res.ok) throw new Error(data.error);
        setInformes((m) => new Map(m).set(id, data as Informe));
        marcar(id, "listo");
      } catch (e) {
        marcar(id, "error", e instanceof Error ? e.message : "Error");
      }
    });
  };

  const enviables = [...sel].filter((id) => informes.get(id) && !informes.get(id)!.enviado_en && (filas.find((f) => f.id === id)?.enlaces ?? 0) > 0);
  const enviar = () =>
    enLotes(enviables, async (id) => {
      marcar(id, "enviando");
      try {
        const res = await fetch(`/api/informes/${informes.get(id)!.id}/envio`, { method: "POST" });
        const data = await leerJson<{ estado: "enviado" | "en_cola"; destinatarios: { correo: string }[] }>(res);
        if (!res.ok) throw new Error(data.error);
        setInformes((m) => new Map(m).set(id, { ...m.get(id)!, enviado_en: new Date().toISOString() }));
        marcar(id, data.estado ?? "en_cola");
      } catch (e) {
        marcar(id, "error", e instanceof Error ? e.message : "Error");
      }
    });

  const hechos = [...prog.values()].filter((p) => ["listo", "enviado", "en_cola", "error"].includes(p.estado)).length;
  const total = prog.size;
  const informeViendo = viendo !== null ? informes.get(viendo) : null;
  const chip = "rounded-full border border-[#D9D9D6] bg-white px-3 py-1.5 text-sm hover:border-[#1D1D1B]";

  return (
    <div className="min-h-screen bg-[#F5F5F2] pb-32 text-[#1D1D1B]">
      <header className="border-b-[6px] border-[#C8102E] bg-[#FFCD00]">
        <div className="mx-auto max-w-6xl px-6 pb-7 pt-5">
          <Link href={`/secretaria?anio=${anio}`} className="text-sm font-medium text-[#1D1D1B]/70 hover:text-[#1D1D1B]">← Tablero</Link>
          <h1 className="mt-2 text-3xl font-black tracking-tight">Informes para las entidades</h1>
          <p className="mt-1 max-w-2xl text-sm text-[#1D1D1B]/80">
            Lucero lee los datos de cada entidad y redacta un informe corto y motivador: qué lograron, dónde pueden ganar más y el próximo paso.
            Revísalo y envíalo a los enlaces.
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6">
        {migracionPendiente && (
          <p className="mt-5 rounded-2xl bg-[#C8102E] px-4 py-3 text-sm font-medium text-white">
            Falta aplicar la migración de informes: <code>docker compose exec -T db psql -U confia -d confia &lt; db/006_informes.sql</code>
          </p>
        )}
        {!correoReal && (
          <p className="mt-5 rounded-2xl border border-dashed border-[#5F5F5F] bg-white px-4 py-3 text-sm text-[#5F5F5F]">
            Buzón de Microsoft 365 sin configurar: los envíos quedan registrados <b>en cola</b>. Para enviar de verdad, define <code>GRAPH_MAIL_SENDER</code> y las credenciales de Azure (permiso Mail.Send).
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-bold uppercase tracking-wider text-[#5F5F5F]">Elegir</span>
          <button type="button" className={chip} onClick={() => elegir(() => true)}>Todas ({filas.length})</button>
          <button type="button" className={chip} onClick={() => elegir((f) => f.estado === "critico" || f.estado === "riesgo")}>Lejos de la meta</button>
          <button type="button" className={chip} onClick={() => elegir((f) => f.estado === "cerca")}>Se cierran con quienes están a un paso</button>
          <button type="button" className={chip} onClick={() => elegir((f) => f.estado === "cumple")}>Cumplen</button>
          <button type="button" className={chip} onClick={() => elegir((f) => !informes.get(f.id))}>Sin informe</button>
          <button type="button" className="px-2 text-sm font-semibold text-[#C8102E] hover:underline" onClick={() => setSel(new Set())}>Ninguna</button>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar entidad o sector…" aria-label="Buscar entidad"
            className="ml-auto w-64 rounded-full border border-[#D9D9D6] bg-white px-4 py-1.5 text-sm outline-none focus:border-[#1D1D1B]" />
        </div>

        <section className="mt-4 overflow-hidden rounded-3xl border border-[#E6E6E6] bg-white">
          <table className="w-full text-sm">
            <thead className="bg-[#FAFAF8] text-left text-xs text-[#5F5F5F]">
              <tr>
                <th className="w-10 py-3 pl-5">
                  <input type="checkbox" aria-label="Elegir todas las visibles" className="accent-[#C8102E]"
                    checked={visibles.length > 0 && visibles.every((f) => sel.has(f.id))}
                    onChange={(e) => setSel((s) => { const n = new Set(s); visibles.forEach((f) => (e.target.checked ? n.add(f.id) : n.delete(f.id))); return n; })} />
                </th>
                <th className="py-3 pr-3 font-medium">Entidad</th>
                <th className="py-3 pr-3 font-medium">Estado</th>
                <th className="py-3 pr-3 text-right font-medium">Enlaces</th>
                <th className="py-3 pr-3 font-medium">Informe</th>
                <th className="py-3 pr-5" />
              </tr>
            </thead>
            <tbody>
              {visibles.map((f) => {
                const inf = informes.get(f.id);
                const p = prog.get(f.id);
                return (
                  <tr key={f.id} className={`border-t border-[#E6E6E6] ${sel.has(f.id) ? "bg-[#FFFBE6]" : ""}`}>
                    <td className="py-3 pl-5">
                      <input type="checkbox" aria-label={`Elegir ${f.nombre}`} className="accent-[#C8102E]" checked={sel.has(f.id)}
                        onChange={() => setSel((s) => { const n = new Set(s); if (n.has(f.id)) n.delete(f.id); else n.add(f.id); return n; })} />
                    </td>
                    <td className="py-3 pr-3">
                      <Link href={`/entidad/${f.id}?anio=${anio}`} className="font-medium hover:text-[#C8102E] hover:underline">{f.nombre}</Link>
                      <p className="text-xs text-[#5F5F5F]">{f.sector} · {numero(f.pct, 1)} % certificado</p>
                    </td>
                    <td className="py-3 pr-3"><Estado estado={f.estado} /></td>
                    <td className="py-3 pr-3 text-right tabular-nums">{f.enlaces || <span className="text-[#C8102E]">0</span>}</td>
                    <td className="py-3 pr-3 text-xs">
                      {p && p.estado !== "listo" ? (
                        <EstadoProgreso p={p.estado} error={p.error} />
                      ) : inf ? (
                        inf.enviado_en ? <span className="text-[#006C10]">✓ Enviado {fecha(inf.enviado_en)}</span> : <span>Borrador {fecha(inf.creado_en)}</span>
                      ) : (
                        <span className="text-[#5F5F5F]">—</span>
                      )}
                    </td>
                    <td className="py-3 pr-5 text-right">
                      {inf && <button type="button" onClick={() => setViendo(f.id)} className="text-sm font-semibold text-[#C8102E] hover:underline">Ver</button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </main>

      {/* Barra de acciones */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E6E6E6] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-6 py-4">
          <p className="text-sm"><b>{sel.size}</b> entidades elegidas</p>
          {total > 0 && (
            <div className="flex items-center gap-2 text-xs text-[#5F5F5F]">
              <div className="h-2 w-40 overflow-hidden rounded-full bg-[#F5F5F2]">
                <div className="h-full rounded-full bg-[#FFCD00] transition-all" style={{ width: `${(100 * hechos) / total}%` }} />
              </div>
              {hechos} de {total}
            </div>
          )}
          <button type="button" disabled={!sel.size || ocupado} onClick={redactar}
            className="ml-auto inline-flex items-center gap-2 rounded-full bg-[#C8102E] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#8A0C20] disabled:opacity-40">
            <Lucero expresion="feliz" tamano={22} className="-my-1 mr-1 inline-block align-middle" />Redactar {sel.size || ""} informe{sel.size === 1 ? "" : "s"}
          </button>
          <button type="button" disabled={!enviables.length || ocupado} onClick={enviar}
            className="rounded-full bg-[#1D1D1B] px-5 py-2.5 text-sm font-bold text-white hover:bg-black disabled:opacity-40">
            Enviar {enviables.length || ""} a enlaces
          </button>
        </div>
      </div>

      {informeViendo && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={() => setViendo(null)}>
          <div className="h-full w-full max-w-2xl overflow-auto bg-[#F5F5F2] p-6 shadow-2xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="mb-4 flex items-center justify-between">
              <p className="text-sm font-semibold">Asunto: {informeViendo.contenido.asunto}</p>
              <button type="button" onClick={() => setViendo(null)} className="rounded-full px-3 py-1 text-2xl leading-none hover:bg-white" aria-label="Cerrar">×</button>
            </div>
            <VistaInforme entidad={informeViendo.entidad} anio={informeViendo.anio} c={informeViendo.contenido} simulado={informeViendo.simulado} />
          </div>
        </div>
      )}
    </div>
  );
}

const fecha = fechaCorta;

function EstadoProgreso({ p, error }: { p: Progreso; error?: string }) {
  const t: Record<Progreso, string> = {
    esperando: "En espera…",
    redactando: "Lucero está redactando…",
    listo: "Listo",
    enviando: "Enviando…",
    enviado: "✓ Enviado",
    en_cola: "✓ En cola de envío",
    error: `No se pudo: ${error ?? ""}`,
  };
  return <span className={p === "error" ? "text-[#C8102E]" : p === "enviado" || p === "en_cola" ? "text-[#006C10]" : "text-[#1D1D1B]"}>{t[p]}</span>;
}
