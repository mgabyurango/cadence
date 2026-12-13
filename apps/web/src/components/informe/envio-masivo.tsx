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
  const chip = "rounded-full bg-arena px-3.5 py-1.5 text-sm font-bold text-tinta hover:bg-linea";

  return (
    <div className="min-h-screen bg-papel pb-32 text-tinta">
      <header>
        <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-6 px-5 pt-8 sm:px-8">
          <div className="max-w-2xl space-y-3">
          <Link href={`/secretaria?anio=${anio}`} className="text-sm font-bold text-ladrillo hover:underline">← Tablero</Link>
          <p className="text-xs font-bold tracking-wider text-tinta-suave uppercase">Secretaría General</p>
          <h1 className="text-4xl leading-tight font-semibold sm:text-5xl">Informes para las entidades</h1>
          <p className="text-[17px] leading-relaxed">
            Lucero lee los datos de cada entidad y redacta un informe corto y motivador: qué lograron, dónde pueden ganar más y el próximo paso.
            Revísalo y envíalo a los enlaces.
          </p>
          </div>
          <Lucero expresion="concentrada" tamano={120} prioridad />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 sm:px-8">
        {migracionPendiente && (
          <p className="mt-6 rounded-2xl bg-ladrillo-claro px-4 py-3 text-sm font-bold text-ladrillo-oscuro">
            Falta aplicar la migración de informes: <code>docker compose exec -T db psql -U confia -d confia &lt; db/006_informes.sql</code>
          </p>
        )}
        {!correoReal && (
          <p className="mt-6 rounded-2xl bg-arena px-4 py-3 text-sm text-tinta">
            Buzón de Microsoft 365 sin configurar: los envíos quedan registrados <b>en cola</b>. Para enviar de verdad, define <code>GRAPH_MAIL_SENDER</code> y las credenciales de Azure (permiso Mail.Send).
          </p>
        )}

        <div className="mt-8 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-bold uppercase tracking-wider text-tinta-suave">Elegir</span>
          <button type="button" className={chip} onClick={() => elegir(() => true)}>Todas ({filas.length})</button>
          <button type="button" className={chip} onClick={() => elegir((f) => f.estado === "critico" || f.estado === "riesgo")}>Lejos de la meta</button>
          <button type="button" className={chip} onClick={() => elegir((f) => f.estado === "cerca")}>Se cierran con quienes están a un paso</button>
          <button type="button" className={chip} onClick={() => elegir((f) => f.estado === "cumple")}>Cumplen</button>
          <button type="button" className={chip} onClick={() => elegir((f) => !informes.get(f.id))}>Sin informe</button>
          <button type="button" className="px-2 text-sm font-semibold text-ladrillo hover:underline" onClick={() => setSel(new Set())}>Ninguna</button>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar entidad o sector…" aria-label="Buscar entidad"
            className="ml-auto w-64 rounded-lg border border-linea bg-white px-3 py-2 text-sm outline-none focus:border-tinta" />
        </div>

        <section className="mt-6 overflow-x-auto border-t-[3px] border-tinta">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="text-left text-xs font-bold tracking-wider text-tinta-suave uppercase">
              <tr>
                <th className="w-10 py-3 pl-2">
                  <input type="checkbox" aria-label="Elegir todas las visibles" className="accent-ladrillo"
                    checked={visibles.length > 0 && visibles.every((f) => sel.has(f.id))}
                    onChange={(e) => setSel((s) => { const n = new Set(s); visibles.forEach((f) => (e.target.checked ? n.add(f.id) : n.delete(f.id))); return n; })} />
                </th>
                <th className="py-3 pr-3 font-medium">Entidad</th>
                <th className="py-3 pr-3 font-medium">Estado</th>
                <th className="py-3 pr-3 text-right font-medium">Enlaces</th>
                <th className="py-3 pr-3 font-medium">Informe</th>
                <th className="py-3 pr-2" />
              </tr>
            </thead>
            <tbody>
              {visibles.map((f) => {
                const inf = informes.get(f.id);
                const p = prog.get(f.id);
                return (
                  <tr key={f.id} className={`border-t border-linea ${sel.has(f.id) ? "bg-lucero-claro" : ""}`}>
                    <td className="py-3 pl-2">
                      <input type="checkbox" aria-label={`Elegir ${f.nombre}`} className="accent-ladrillo" checked={sel.has(f.id)}
                        onChange={() => setSel((s) => { const n = new Set(s); if (n.has(f.id)) n.delete(f.id); else n.add(f.id); return n; })} />
                    </td>
                    <td className="py-3 pr-3">
                      <Link href={`/entidad/${f.id}?anio=${anio}`} className="font-bold hover:text-ladrillo hover:underline">{f.nombre}</Link>
                      <p className="text-xs text-tinta-suave">{f.sector} · {numero(f.pct, 1)} % certificado</p>
                    </td>
                    <td className="py-3 pr-3"><Estado estado={f.estado} /></td>
                    <td className="py-3 pr-3 text-right tabular-nums">{f.enlaces || <span className="font-bold text-ladrillo">0</span>}</td>
                    <td className="py-3 pr-3 text-xs">
                      {p && p.estado !== "listo" ? (
                        <EstadoProgreso p={p.estado} error={p.error} />
                      ) : inf ? (
                        inf.enviado_en ? <span className="text-cerro">✓ Enviado {fecha(inf.enviado_en)}</span> : <span>Borrador {fecha(inf.creado_en)}</span>
                      ) : (
                        <span className="text-tinta-suave">—</span>
                      )}
                    </td>
                    <td className="py-3 pr-2 text-right">
                      {inf && <button type="button" onClick={() => setViendo(f.id)} className="text-sm font-semibold text-ladrillo hover:underline">Ver</button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </main>

      {/* Barra de acciones */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-linea bg-papel">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-5 py-4 sm:px-8">
          <p className="text-sm"><b>{sel.size}</b> entidades elegidas</p>
          {total > 0 && (
            <div className="flex items-center gap-2 text-xs text-tinta-suave">
              <div className="h-2 w-40 overflow-hidden rounded-full bg-arena">
                <div className="h-full rounded-full bg-ladrillo transition-all" style={{ width: `${(100 * hechos) / total}%` }} />
              </div>
              {hechos} de {total}
            </div>
          )}
          <button type="button" disabled={!sel.size || ocupado} onClick={redactar}
            className="ml-auto inline-flex items-center gap-2 rounded-full bg-arena px-5 py-2.5 font-display text-sm font-semibold text-tinta hover:bg-linea disabled:opacity-40">
            <Lucero expresion="feliz" tamano={22} className="-my-1 mr-1 inline-block align-middle" />Redactar {sel.size || ""} informe{sel.size === 1 ? "" : "s"}
          </button>
          <button type="button" disabled={!enviables.length || ocupado} onClick={enviar}
            className="rounded-full bg-ladrillo px-5 py-2.5 font-display text-sm font-semibold text-white hover:bg-ladrillo-oscuro disabled:opacity-40">
            Enviar {enviables.length || ""} a enlaces
          </button>
        </div>
      </div>

      {informeViendo && (
        <div className="fixed inset-0 z-50 flex justify-end bg-tinta/40" onClick={() => setViendo(null)}>
          <div className="h-full w-full max-w-2xl overflow-auto bg-papel p-6" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="mb-4 flex items-center justify-between">
              <p className="text-sm font-semibold">Asunto: {informeViendo.contenido.asunto}</p>
              <button type="button" onClick={() => setViendo(null)} className="rounded-full px-3 py-1 text-2xl leading-none hover:bg-arena" aria-label="Cerrar">×</button>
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
  return <span className={p === "error" ? "font-bold text-ladrillo" : p === "enviado" || p === "en_cola" ? "font-bold text-cerro" : "text-tinta"}>{t[p]}</span>;
}
