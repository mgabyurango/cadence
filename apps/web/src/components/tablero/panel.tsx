"use client";

// Tablero interactivo de la Secretaría General. Todo se filtra y agrega en el navegador.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { diagnosticoEntidad, type EstadoMeta } from "@/lib/diagnostico";
import type { DatosTablero } from "@/lib/tablero-datos";
import type { MetaReto, PilotoControl, Tendencias } from "@/lib/tablero";
import { fechaHora } from "@/lib/formato";
import { BarrasH, ColumnasSemana, LineaAcumulada, LineasMes, MapaCalor } from "./graficos";
import { LoQueDicen } from "./lo-que-dicen";
import { PilotoVsControl } from "./piloto-control";
import { filasMetas, TablaMetas } from "./metas";
import { MultiSelect } from "./multiselect";
import { fmt, MESES, NOMBRE_CANAL, NOMBRE_MODALIDAD, NOMBRE_TIPO, pct, T } from "./tema";
import { Tarjeta } from "./tarjeta";
import { ProveedorTip, useTip } from "./tip";
import { Lucero } from "@/components/lucero";

// ---------- Filtros ----------

type Filtros = {
  sectores: string[];
  entidades: number[]; // ids
  canales: number[];
  tipos: number[];
  experiencia: number[]; // 0 con experiencia, 1 nuevo
  modalidades: number[];
  ciclos: number[];
  cursos: number[]; // índices
  meses: [number, number];
};
const VACIO: Filtros = { sectores: [], entidades: [], canales: [], tipos: [], experiencia: [], modalidades: [], ciclos: [], cursos: [], meses: [0, 11] };
const CLAVES: [keyof Filtros, string][] = [
  ["sectores", "sector"], ["entidades", "entidad"], ["canales", "canal"], ["tipos", "tipo"], ["experiencia", "exp"],
  ["modalidades", "modalidad"], ["ciclos", "ciclo"], ["cursos", "tema"],
];

function leerURL(sp: Record<string, string | undefined>): Filtros {
  const f: Filtros = structuredClone(VACIO);
  for (const [k, q] of CLAVES) {
    const v = sp[q];
    if (!v) continue;
    const partes = v.split(",").filter(Boolean);
    (f[k] as unknown[]) = k === "sectores" ? partes : partes.map(Number).filter(Number.isFinite);
  }
  if (sp.meses) {
    const [a, b] = sp.meses.split("-").map(Number);
    if (a >= 0 && b <= 11 && a <= b) f.meses = [a, b];
  }
  return f;
}

function escribirURL(f: Filtros, anio: number) {
  const p = new URLSearchParams({ anio: String(anio) });
  for (const [k, q] of CLAVES) if ((f[k] as unknown[]).length) p.set(q, (f[k] as unknown[]).join(","));
  if (f.meses[0] !== 0 || f.meses[1] !== 11) p.set("meses", `${f.meses[0]}-${f.meses[1]}`);
  window.history.replaceState(null, "", `?${p.toString()}`);
}

const alternar = <V,>(xs: V[], v: V) => (xs.includes(v) ? xs.filter((x) => x !== v) : [...xs, v]);

// ---------- Componente ----------

type PropsPanel = { datos: DatosTablero; metas: MetaReto[] | null; pilotoControl: PilotoControl; tendencias: Tendencias; anios: number[]; inicial: Record<string, string | undefined> };

export function PanelSecretaria(props: PropsPanel) {
  return (
    <ProveedorTip>
      <Panel {...props} />
    </ProveedorTip>
  );
}

type Pestana = "resumen" | "entidades" | "formacion" | "ciudadania";

function Panel({ datos: D, metas, pilotoControl, tendencias, anios, inicial }: PropsPanel) {
  const router = useRouter();
  const [f, setF] = useState<Filtros>(() => leerURL(inicial));
  const [tab, setTab] = useState<Pestana>((inicial.vista as Pestana) || "resumen");
  useEffect(() => escribirURL(f, D.anio), [f, D.anio]);
  const set = (p: Partial<Filtros>) => setF((x) => ({ ...x, ...p }));

  const idxEntidad = useMemo(() => new Map(D.entidades.map((e, i) => [e.id, i])), [D.entidades]);
  const mesSemana = useMemo(() => D.semanas.map((s) => Number(s.slice(5, 7)) - 1), [D.semanas]);
  const hoySemana = useMemo(() => {
    const t = Date.parse(D.actualizado);
    const i = D.semanas.findIndex((s) => Date.parse(s) > t);
    return i === -1 ? D.semanas.length - 1 : Math.max(0, i - 1);
  }, [D.actualizado, D.semanas]);

  // ---- Personas que pasan los filtros de persona ----
  const ok = useMemo(() => {
    const ents = new Set(f.entidades.map((id) => idxEntidad.get(id)));
    return D.personas.map((p) => {
      const e = D.entidades[p[0]];
      return (!f.sectores.length || f.sectores.includes(e.sector)) &&
        (!ents.size || ents.has(p[0])) &&
        (!f.canales.length || f.canales.includes(p[1])) &&
        (!f.tipos.length || f.tipos.includes(p[2])) &&
        (!f.experiencia.length || f.experiencia.includes(p[3]));
    });
  }, [D, f.sectores, f.entidades, f.canales, f.tipos, f.experiencia, idxEntidad]);

  const filtroSesion = f.modalidades.length > 0 || f.ciclos.length > 0 || f.cursos.length > 0 || f.meses[0] !== 0 || f.meses[1] !== 11;
  const asisOk = useMemo(
    () => D.asistencias.filter((a) =>
      ok[a[0]] &&
      (!f.modalidades.length || f.modalidades.includes(a[2])) &&
      (!f.ciclos.length || f.ciclos.includes(D.cursos[a[3]].ciclo)) &&
      (!f.cursos.length || f.cursos.includes(a[3])) &&
      mesSemana[a[1]] >= f.meses[0] && mesSemana[a[1]] <= f.meses[1]),
    [D, ok, f.modalidades, f.ciclos, f.cursos, f.meses, mesSemana],
  );

  // ---- Agregados por persona / entidad ----
  const A = useMemo(() => {
    const nE = D.entidades.length;
    const e = { planta: new Array(nE).fill(0), entrenados: new Array(nE).fill(0), dos: new Array(nE).fill(0), cert: new Array(nE).fill(0), listos: new Array(nE).fill(0) };
    const k = { planta: 0, entrenados: 0, una: 0, dos: 0, tres: 0, cert: 0, listos: 0, rec: 0, activos: 0, acceso: 0 };
    D.personas.forEach((p, i) => {
      if (!ok[i]) return;
      const [ei, , , , n, c, r, act] = p;
      k.planta++; e.planta[ei]++;
      if (n > 0) { k.entrenados++; e.entrenados[ei]++; }
      if (n === 1) k.una++;
      if (n === 2) { k.dos++; e.dos[ei]++; }
      if (n >= 3) k.tres++;
      if (c) { k.cert++; e.cert[ei]++; if (r) k.rec++; }
      if (n >= 3 && !c) { k.listos++; e.listos[ei]++; }
      if (D.entidades[ei].piloto) { k.acceso++; if (act) k.activos++; }
    });
    const filas = D.entidades.map((en, i) => {
      const meta = Math.ceil(0.1 * e.planta[i]);
      const base = { meta, certificados: e.cert[i], listos_sin_emitir: e.listos[i], a_un_paso: e.dos[i] };
      return { i, ...en, planta: e.planta[i], entrenados: e.entrenados[i], ...base, pct: pct(e.cert[i], e.planta[i]), ...diagnosticoEntidad(base) };
    }).filter((x) => x.planta > 0);
    const meta = filas.reduce((s, x) => s + x.meta, 0);
    const cubiertos = filas.reduce((s, x) => s + Math.min(x.certificados, x.meta), 0);
    const sectores = new Map<string, { meta: number; cubiertos: number; planta: number; cert: number; entidades: number; cumplen: number }>();
    for (const x of filas) {
      const s = sectores.get(x.sector) ?? { meta: 0, cubiertos: 0, planta: 0, cert: 0, entidades: 0, cumplen: 0 };
      s.meta += x.meta; s.cubiertos += Math.min(x.certificados, x.meta); s.planta += x.planta; s.cert += x.certificados;
      s.entidades++; if (x.estado === "cumple") s.cumplen++;
      sectores.set(x.sector, s);
    }
    return { k, filas, meta, cubiertos, sectores };
  }, [D, ok]);

  const conteoEstado = (s: EstadoMeta) => A.filas.filter((x) => x.estado === s).length;

  // ---- Series de tiempo ----
  const semanal = useMemo(() => {
    const s = D.modalidades.map(() => new Array(D.semanas.length).fill(0));
    for (const a of asisOk) s[a[2]][a[1]]++;
    return s;
  }, [asisOk, D.modalidades, D.semanas.length]);

  const acumulado = useMemo(() => {
    const porSemana = new Array(D.semanas.length).fill(0);
    for (const c of D.certificados) if (ok[c[0]]) porSemana[c[1]]++;
    for (let i = 1; i < porSemana.length; i++) porSemana[i] += porSemana[i - 1];
    return porSemana;
  }, [D.certificados, D.semanas.length, ok]);

  // ---- Formación ----
  const porCurso = useMemo(() => {
    const r = D.cursos.map(() => ({ asis: 0, sat: 0, util: 0, nfb: 0, rec: 0, nrec: 0 }));
    for (const a of asisOk) r[a[3]].asis++;
    const cursoOk = (c: number) => (!f.ciclos.length || f.ciclos.includes(D.cursos[c].ciclo)) && (!f.cursos.length || f.cursos.includes(c));
    for (const x of D.feedback) if (ok[x[0]] && cursoOk(x[1])) { r[x[1]].sat += x[2]; r[x[1]].util += x[3]; r[x[1]].nfb++; }
    for (const x of D.recordacion) if (ok[x[0]] && cursoOk(x[1])) { r[x[1]].rec += x[2]; r[x[1]].nrec++; }
    return D.cursos.map((c, i) => ({
      i, ...c, asis: r[i].asis,
      sat: r[i].nfb ? r[i].sat / r[i].nfb : NaN, util: r[i].nfb ? r[i].util / r[i].nfb : NaN, nfb: r[i].nfb,
      recuerda: r[i].nrec ? (100 * r[i].rec) / r[i].nrec : NaN, nrec: r[i].nrec,
    })).filter((c) => c.asis > 0 || c.nfb > 0)
      // con menos de 10 respuestas el promedio no es confiable: va al final
      .sort((a, b) => Number(b.nfb >= 10) - Number(a.nfb >= 10) || (b.sat || 0) - (a.sat || 0));
  }, [D, asisOk, ok, f.ciclos, f.cursos]);

  const mesesConDatos = useMemo(() => {
    const s = new Set(asisOk.map((a) => mesSemana[a[1]]));
    return [...s].sort((a, b) => a - b);
  }, [asisOk, mesSemana]);

  const calor = useMemo(() => {
    // Filas: sectores; si hay un solo sector (o entidades elegidas), sus entidades.
    const porEntidad = f.sectores.length === 1 || f.entidades.length > 0;
    const clave = (pi: number) => (porEntidad ? String(D.personas[pi][0]) : D.entidades[D.personas[pi][0]].sector);
    const m = new Map<string, number[]>();
    for (const a of asisOk) {
      const k = clave(a[0]);
      if (!m.has(k)) m.set(k, new Array(12).fill(0));
      m.get(k)![mesSemana[a[1]]]++;
    }
    const filas = [...m.entries()].sort((a, b) => b[1].reduce((x, y) => x + y) - a[1].reduce((x, y) => x + y)).slice(0, 18);
    return {
      porEntidad,
      filas: filas.map(([k]) => ({ clave: k, etiqueta: porEntidad ? D.entidades[Number(k)].nombre : k })),
      valores: filas.map(([, v]) => mesesConDatos.map((mm) => v[mm])),
    };
  }, [asisOk, D, f.sectores.length, f.entidades.length, mesSemana, mesesConDatos]);

  // ---- Ciudadanía ----
  const qr = useMemo(() => {
    const m = new Map<number, { n: [number, number]; bajo: [number, number]; nores: [number, number] }>();
    for (const q of D.qr) {
      if (!ok[q[0]]) continue;
      const x = m.get(q[1]) ?? { n: [0, 0], bajo: [0, 0], nores: [0, 0] };
      x.n[q[4]]++; x.bajo[q[4]] += q[2]; x.nores[q[4]] += q[3];
      m.set(q[1], x);
    }
    const meses = [...m.keys()].sort((a, b) => a - b);
    const tot = { n: [0, 0], bajo: [0, 0], nores: [0, 0] };
    for (const x of m.values()) for (const j of [0, 1]) { tot.n[j] += x.n[j]; tot.bajo[j] += x.bajo[j]; tot.nores[j] += x.nores[j]; }
    return { meses, m, tot };
  }, [D.qr, ok]);

  const recordacion = useMemo(() => {
    let s = 0, n = 0;
    for (const r of D.recordacion) if (ok[r[0]]) { s += r[2]; n++; }
    return { pct: pct(s, n), n };
  }, [D.recordacion, ok]);

  const lineaBase = useMemo(() => {
    const ents = new Set(f.entidades.map((id) => idxEntidad.get(id)));
    const canalesSel = f.canales.map((c) => D.canales[c]);
    const filasLB = D.lineaBase.filter(([ei, canal]) => {
      if ((f.sectores.length || ents.size) && ei < 0) return false;
      if (f.sectores.length && !f.sectores.includes(D.entidades[ei].sector)) return false;
      if (ents.size && !ents.has(ei)) return false;
      if (canalesSel.length && !canalesSel.includes(canal)) return false;
      return true;
    });
    const porCanal = new Map<string, { n: number; st: number; nt: number; bajo: number; nores: number; rec: number }>();
    const porEnt = new Map<string, { n: number; nores: number; canal: string }>();
    for (const [ei, canal, n, st, nt, bajo, nores, rec] of filasLB) {
      const c = porCanal.get(canal) ?? { n: 0, st: 0, nt: 0, bajo: 0, nores: 0, rec: 0 };
      c.n += n; c.st += st; c.nt += nt; c.bajo += bajo; c.nores += nores; c.rec += rec;
      porCanal.set(canal, c);
      const nombre = ei >= 0 ? D.entidades[ei].nombre : D.lineaBaseNombres[-ei - 1];
      const k = `${nombre}|${canal}`;
      const e = porEnt.get(k) ?? { n: 0, nores: 0, canal };
      e.n += n; e.nores += nores;
      porEnt.set(k, e);
    }
    const peores = [...porEnt.entries()].filter(([, v]) => v.n >= 30)
      .map(([k, v]) => ({ nombre: k.split("|")[0], ...v, pct: pct(v.nores, v.n) }))
      .sort((a, b) => b.pct - a.pct).slice(0, 8);
    // Razones de "no resuelto" (mismos filtros de sector, entidad y canal)
    const razon = new Map<number, number>();
    const razonEnt = new Map<number, Map<number, number>>();
    for (const [ei, canal, ri, n] of D.razones) {
      if ((f.sectores.length || ents.size) && ei < 0) continue;
      if (f.sectores.length && !f.sectores.includes(D.entidades[ei].sector)) continue;
      if (ents.size && !ents.has(ei)) continue;
      if (canalesSel.length && !canalesSel.includes(canal)) continue;
      razon.set(ri, (razon.get(ri) ?? 0) + n);
      if (ei >= 0) {
        const m = razonEnt.get(ei) ?? new Map<number, number>();
        m.set(ri, (m.get(ri) ?? 0) + n);
        razonEnt.set(ei, m);
      }
    }
    const totalRazones = [...razon.values()].reduce((a, b) => a + b, 0);
    const razones = [...razon.entries()].sort((a, b) => b[1] - a[1]).map(([ri, n]) => ({ razon: D.razonesNombres[ri], n, pct: pct(n, totalRazones) }));
    const razonPorEntidad = [...razonEnt.entries()]
      .map(([ei, m]) => {
        const total = [...m.values()].reduce((a, b) => a + b, 0);
        const [ri, n] = [...m.entries()].sort((a, b) => b[1] - a[1])[0];
        return { nombre: D.entidades[ei].nombre, total, razon: D.razonesNombres[ri], pct: pct(n, total) };
      })
      .filter((x) => x.total >= 10)
      .sort((a, b) => b.total - a.total);
    return { porCanal: [...porCanal.entries()].sort((a, b) => b[1].n - a[1].n), peores, razones, totalRazones, razonPorEntidad };
  }, [D, f.sectores, f.entidades, f.canales, idxEntidad]);

  // ---- Chips de filtros activos ----
  const chips: { texto: string; quitar: () => void }[] = [
    ...f.sectores.map((s) => ({ texto: s, quitar: () => set({ sectores: f.sectores.filter((x) => x !== s) }) })),
    ...f.entidades.map((id) => ({ texto: D.entidades[idxEntidad.get(id) ?? 0]?.nombre ?? String(id), quitar: () => set({ entidades: f.entidades.filter((x) => x !== id) }) })),
    ...f.canales.map((c) => ({ texto: `Canal ${NOMBRE_CANAL[D.canales[c]]}`, quitar: () => set({ canales: f.canales.filter((x) => x !== c) }) })),
    ...f.tipos.map((t) => ({ texto: NOMBRE_TIPO[D.tipos[t]], quitar: () => set({ tipos: f.tipos.filter((x) => x !== t) }) })),
    ...f.experiencia.map((x) => ({ texto: x ? "Nuevos (< 1 año)" : "Con experiencia", quitar: () => set({ experiencia: f.experiencia.filter((y) => y !== x) }) })),
    ...f.modalidades.map((m) => ({ texto: NOMBRE_MODALIDAD[m], quitar: () => set({ modalidades: f.modalidades.filter((x) => x !== m) }) })),
    ...f.ciclos.map((c) => ({ texto: `Ciclo ${c}`, quitar: () => set({ ciclos: f.ciclos.filter((x) => x !== c) }) })),
    ...f.cursos.map((c) => ({ texto: D.cursos[c].nombre, quitar: () => set({ cursos: f.cursos.filter((x) => x !== c) }) })),
    ...(f.meses[0] !== 0 || f.meses[1] !== 11 ? [{ texto: `${MESES[f.meses[0]]}–${MESES[f.meses[1]]}`, quitar: () => set({ meses: [0, 11] }) }] : []),
  ];

  const enlacePersonas = (estado: string) => {
    const p = new URLSearchParams({ anio: String(D.anio), estado });
    if (f.sectores.length === 1) p.set("sector", f.sectores[0]);
    if (f.entidades.length === 1) p.set("entidad", String(f.entidades[0]));
    return `/secretaria/personas?${p.toString()}`;
  };

  const { k } = A;
  const faltan = Math.max(0, A.meta - A.cubiertos);
  const sim = D.simulado;

  return (
    <div className="min-h-screen bg-papel text-tinta">
      {/* ---------- Encabezado ---------- */}
      <header>
        <div className="mx-auto max-w-7xl px-5 pt-8 pb-6 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-bold tracking-wider text-tinta-suave uppercase">Secretaría General · Alcaldía Mayor de Bogotá</p>
              <h1 className="text-4xl leading-tight font-semibold sm:text-5xl">Cuidadores de la Confianza</h1>
              <p className="text-[17px] leading-relaxed">Tablero de control del entrenamiento en habilidades para el servicio</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {sim && (
                <span className="rounded-full border border-dashed border-tinta-suave px-3 py-1 text-xs font-bold text-tinta-suave">Datos simulados del piloto</span>
              )}
              <label className="flex items-center gap-2 text-sm text-tinta-suave">
                Año
                <select value={D.anio} onChange={(e) => router.push(`/secretaria?anio=${e.target.value}`)}
                  className="rounded-lg border border-linea bg-white px-3 py-2 font-semibold text-tinta outline-none focus:border-tinta">
                  {anios.map((a) => <option key={a} value={a}>{a}</option>)}
                </select>
              </label>
              <Link href={enlacePersonas("a_un_paso")} className="rounded-full bg-ladrillo px-4 py-2 font-display text-sm font-semibold text-white hover:bg-ladrillo-oscuro">Seguimiento a personas</Link>
              <Link href={`/secretaria/informes?anio=${D.anio}`} className="rounded-full bg-arena px-4 py-2 font-display text-sm font-semibold text-tinta hover:bg-linea"><Lucero expresion="feliz" tamano={22} className="-my-1 mr-1 inline-block align-middle" />Informes a entidades</Link>
              <Link href="/secretaria/boletin" className="rounded-full bg-arena px-4 py-2 font-display text-sm font-semibold text-tinta hover:bg-linea"><Lucero expresion="emocionada" tamano={22} className="-my-1 mr-1 inline-block align-middle" />Boletín</Link>
              <Link href="/secretaria/casos" className="rounded-full bg-arena px-4 py-2 font-display text-sm font-semibold text-tinta hover:bg-linea">Casos</Link>
            </div>
          </div>
        </div>
      </header>

      {/* ---------- Filtros (fijos arriba) ---------- */}
      <div className="sticky top-0 z-30 border-y border-linea bg-papel">
        <div className="mx-auto max-w-7xl px-5 py-3 sm:px-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-bold uppercase tracking-wider text-tinta-suave">Personas</span>
            <MultiSelect etiqueta="Sector" sel={f.sectores} onChange={(v) => set({ sectores: v as string[] })} buscar
              opciones={[...new Set(D.entidades.map((e) => e.sector))].sort().map((s) => ({ valor: s, texto: s }))} />
            <MultiSelect etiqueta="Entidad" sel={f.entidades} onChange={(v) => set({ entidades: v as number[] })} buscar ancho="w-96"
              opciones={D.entidades.filter((e) => !f.sectores.length || f.sectores.includes(e.sector)).map((e) => ({ valor: e.id, texto: e.nombre }))} />
            <MultiSelect etiqueta="Canal" sel={f.canales} onChange={(v) => set({ canales: v as number[] })}
              opciones={D.canales.slice(0, 4).map((c, i) => ({ valor: i, texto: NOMBRE_CANAL[c] }))} />
            <MultiSelect etiqueta="Vinculación" sel={f.tipos} onChange={(v) => set({ tipos: v as number[] })}
              opciones={D.tipos.map((t, i) => ({ valor: i, texto: NOMBRE_TIPO[t] }))} />
            <MultiSelect etiqueta="Experiencia" sel={f.experiencia} onChange={(v) => set({ experiencia: v as number[] })}
              opciones={[{ valor: 1, texto: "Nuevos (< 1 año atendiendo)" }, { valor: 0, texto: "Con experiencia" }]} />
            <span className="mx-1 h-6 w-px bg-linea" />
            <span className="mr-1 text-xs font-bold uppercase tracking-wider text-tinta-suave">Sesiones</span>
            <MultiSelect etiqueta="Modalidad" sel={f.modalidades} onChange={(v) => set({ modalidades: v as number[] })}
              opciones={NOMBRE_MODALIDAD.map((m, i) => ({ valor: i, texto: m }))} />
            <MultiSelect etiqueta="Ciclo" sel={f.ciclos} onChange={(v) => set({ ciclos: v as number[] })}
              opciones={[1, 2, 3].map((c) => ({ valor: c, texto: ["Ciclo 1 · inicial", "Ciclo 2 · avanzado", "Ciclo 3 · intensivo"][c - 1] }))} />
            <MultiSelect etiqueta="Temática" sel={f.cursos} onChange={(v) => set({ cursos: v as number[] })} buscar ancho="w-96"
              opciones={D.cursos.map((c, i) => ({ valor: i, texto: c.nombre }))} />
            <div className="flex items-center gap-1 rounded-full border border-linea bg-white px-3 py-1.5 text-sm">
              <span className="text-tinta-suave">Meses:</span>
              <select aria-label="Desde" value={f.meses[0]} onChange={(e) => set({ meses: [Number(e.target.value), Math.max(Number(e.target.value), f.meses[1])] })} className="bg-transparent font-medium outline-none">
                {MESES.map((m, i) => <option key={m} value={i}>{m}</option>)}
              </select>
              <span>–</span>
              <select aria-label="Hasta" value={f.meses[1]} onChange={(e) => set({ meses: [Math.min(f.meses[0], Number(e.target.value)), Number(e.target.value)] })} className="bg-transparent font-medium outline-none">
                {MESES.map((m, i) => <option key={m} value={i}>{m}</option>)}
              </select>
            </div>
          </div>
          {chips.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {chips.map((c) => (
                <button key={c.texto} type="button" onClick={c.quitar}
                  className="inline-flex items-center gap-1 rounded-full bg-tinta px-3 py-1 text-xs font-bold text-white hover:bg-tinta-suave">
                  {c.texto} <span aria-hidden>×</span><span className="sr-only">quitar filtro</span>
                </button>
              ))}
              <button type="button" onClick={() => setF(structuredClone(VACIO))} className="ml-1 text-xs font-semibold text-ladrillo hover:underline">Limpiar todo</button>
              <span className="ml-auto text-xs text-tinta-suave">
                {fmt(k.planta)} de {fmt(D.personas.length)} personas
                {filtroSesion && " · modalidad, ciclo, temática y meses filtran las asistencias, no la certificación"}
              </span>
            </div>
          )}
        </div>
      </div>

      <main className="mx-auto max-w-7xl px-5 pb-16 sm:px-8">
        {/* ---------- Cifras clave ---------- */}
        <section className="grid gap-y-8 pt-10 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div className="flex flex-col border-l border-linea px-5">
            <p className="font-display text-7xl leading-none font-normal">{fmt(k.cert)}</p>
            <p className="mt-2 text-[15px] leading-snug">Servidores certificados en {D.anio}</p>
            <p className="mt-2 text-sm text-tinta-suave">
              Cubren <b className="text-ladrillo">{fmt(A.cubiertos)} de {fmt(A.meta)}</b> cupos de la meta (10 % en cada entidad)
            </p>
            <div className="mt-3 h-3 overflow-hidden rounded-full bg-arena" role="meter" aria-valuenow={A.cubiertos} aria-valuemax={A.meta} aria-label="Meta cubierta">
              <div className="h-full rounded-full bg-ladrillo" style={{ width: `${Math.min(100, pct(A.cubiertos, A.meta) || 0)}%` }} />
            </div>
            <p className="mt-2 text-xs text-tinta-suave">
              {fmt(pct(A.cubiertos, A.meta))} % cubierto · faltan {fmt(faltan)} · lo que una entidad certifica de más no cubre a otra
            </p>
          </div>
          <Kpi etiqueta="A un paso" valor={k.dos} detalle="les falta 1 curso de Fundamentos, la evaluación integradora o 2 UA" href={enlacePersonas("a_un_paso")} accion="Ver a quién invitar" acento />
          <Kpi etiqueta="Listos sin diploma" valor={k.listos} detalle="cumplen los requisitos; el diploma se emite solo, así que debería ser 0" href={enlacePersonas("listos")} accion="Ver quiénes son" />
          <div className="flex flex-col border-l border-linea px-5">
            <p className="font-display text-5xl leading-none font-normal">{conteoEstado("cumple")}<span className="text-xl text-tinta-suave"> de {A.filas.length}</span></p>
            <p className="mt-2 text-[15px] leading-snug">Entidades que cumplen el 10 %</p>
            <div className="mt-3 space-y-1">
              {(["cerca", "riesgo", "critico"] as const).map((s) => (
                <button key={s} type="button" onClick={() => setTab("entidades")} className="flex w-full items-center justify-between text-sm hover:underline">
                  <Estado estado={s} /> <b className="tabular-nums">{conteoEstado(s)}</b>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- Pestañas ---------- */}
        <nav className="mt-12 flex gap-1 overflow-x-auto border-b border-linea" role="tablist">
          {([
            ["resumen", "Resumen"],
            ["entidades", `Entidades (${A.filas.length})`],
            ["formacion", "Formación"],
            ["ciudadania", "Metas e indicadores"],
          ] as [Pestana, string][]).map(([id, t]) => (
            <button key={id} role="tab" aria-selected={tab === id} type="button" onClick={() => setTab(id)}
              className={`-mb-px border-b-[3px] px-4 py-2.5 font-display text-[15px] font-semibold whitespace-nowrap transition ${tab === id ? "border-ladrillo text-tinta" : "border-transparent text-tinta-suave hover:text-tinta"}`}>
              {t}
            </button>
          ))}
        </nav>

        {tab === "resumen" && (
          <div className="mt-8 space-y-12">
            <div className="grid gap-x-10 gap-y-12 lg:grid-cols-[1fr_1.5fr]">
              <Tarjeta titulo="¿Dónde se queda la gente?" lectura={`De cada 100 que empezaron, ${fmt(pct(k.tres, k.entrenados))} completan los requisitos de su diploma. ${fmt(k.una)} van en curso.`} sim={sim}
                tabla={[["Etapa", "Personas", "% planta"], ...embudo(k).map((e) => [e.etapa, fmt(e.n), `${fmt(pct(e.n, k.planta), 1)} %`])]}>
                <BarrasH alto={18} anchoEtiqueta="42%"
                  items={embudo(k).map((e, i, arr) => ({
                    clave: e.etapa, etiqueta: e.etapa, valor: e.n, texto: fmt(e.n), color: T.embudo[i],
                    tip: <><b>{e.etapa}</b>: {fmt(e.n)}<br />{fmt(pct(e.n, k.planta), 1)} % de la planta{i ? ` · ${fmt(pct(e.n, arr[i - 1].n))} % de la etapa anterior` : ""}</>,
                  }))} max={k.planta} />
                <p className="mt-3 text-xs text-tinta-suave">{fmt(k.una)} de {fmt(k.entrenados)} van en curso, lejos de su diploma: recordarles su ruta por WhatsApp es la acción más barata.</p>
              </Tarjeta>
              <Tarjeta titulo="Certificados acumulados" lectura={`${fmt(A.filas.length - conteoEstado("cumple"))} entidades siguen por debajo del 10 %. Faltan ${fmt(faltan)} certificados donde sí cuentan.`} sim={sim}
                tabla={[["Semana", "Certificados acumulados"], ...D.semanas.slice(0, hoySemana + 1).map((s, i) => [s, fmt(acumulado[i])])]}>
                <LineaAcumulada semanas={D.semanas} valores={acumulado} meta={A.meta} etiquetaMeta="Suma de metas" hasta={hoySemana} />
              </Tarjeta>
            </div>

            <div className="grid gap-x-10 gap-y-12 lg:grid-cols-2">
              <Tarjeta titulo="Meta cubierta por sector" lectura="Clic en un sector para filtrar todo el tablero." sim={sim}
                tabla={[["Sector", "Cubiertos", "Meta", "%", "Entidades que cumplen"], ...[...A.sectores].map(([s, v]) => [s, fmt(v.cubiertos), fmt(v.meta), `${fmt(pct(v.cubiertos, v.meta))} %`, `${v.cumplen}/${v.entidades}`])]}>
                <BarrasH max={100} referencia={{ valor: 100, etiqueta: "Meta" }} onClick={(s) => set({ sectores: alternar(f.sectores, String(s)) })}
                  items={[...A.sectores].sort((a, b) => pct(a[1].cubiertos, a[1].meta) - pct(b[1].cubiertos, b[1].meta)).map(([s, v]) => ({
                    clave: s, etiqueta: s, sub: `${v.cumplen} de ${v.entidades} entidades cumplen`, valor: pct(v.cubiertos, v.meta),
                    texto: `${fmt(pct(v.cubiertos, v.meta))} %`, activo: f.sectores.includes(s),
                    color: f.sectores.includes(s) ? T.rojo : T.grisDato,
                    tip: <><b>{s}</b><br />{fmt(v.cubiertos)} de {fmt(v.meta)} cupos de meta · {fmt(v.cert)} certificados<br />{fmt(v.planta)} personas atienden</>,
                  }))} />
              </Tarjeta>
              <Tarjeta titulo="Prioridades de esta semana" lectura="Entidades donde menos esfuerzo cierra más brecha: primero acompañar a quienes están a un paso de su diploma." sim={sim}>
                <ol className="divide-y divide-linea">
                  {A.filas.filter((x) => x.estado !== "cumple").sort((a, b) => Math.min(b.faltan, b.a_un_paso + b.listos_sin_emitir) - Math.min(a.faltan, a.a_un_paso + a.listos_sin_emitir)).slice(0, 9).map((x, n) => (
                    <li key={x.id} className="flex items-start gap-3 py-2.5">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-arena font-display text-sm">{n + 1}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                          <Link href={`/entidad/${x.id}?anio=${D.anio}`} className="min-w-0 text-sm font-bold hover:text-ladrillo hover:underline sm:truncate">{x.nombre}</Link>
                          <Estado estado={x.estado} />
                        </div>
                        <p className="text-xs text-tinta-suave">Faltan {fmt(x.faltan)} · {x.accion}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </Tarjeta>
            </div>

            <Tarjeta titulo="Asistencias válidas por semana" lectura="Clic en la leyenda para filtrar por modalidad; clic en una barra para ver solo ese mes." sim={sim}
              tabla={[["Semana", ...NOMBRE_MODALIDAD], ...D.semanas.map((s, i) => [s, ...semanal.map((x) => fmt(x[i]))]).filter((r) => r.slice(1).some((v) => v !== "0"))]}>
              <Leyenda sel={f.modalidades} onClick={(m) => set({ modalidades: alternar(f.modalidades, m) })} />
              <ColumnasSemana semanas={D.semanas} rango={f.meses}
                series={semanal.map((v, i) => ({ nombre: NOMBRE_MODALIDAD[i], color: T.modalidad[i], valores: v }))}
                onSemana={(i) => { const m = mesSemana[i]; set({ meses: f.meses[0] === m && f.meses[1] === m ? [0, 11] : [m, m] }); }} />
            </Tarjeta>
          </div>
        )}

        {tab === "entidades" && <TablaEntidades filas={A.filas} anio={D.anio} seleccion={f.entidades} onFiltrar={(id) => set({ entidades: alternar(f.entidades, id) })} sim={sim} />}

        {tab === "formacion" && (
          <div className="mt-8 space-y-12">
            <Tarjeta titulo="¿Qué temáticas funcionan?" sim={sim}
              lectura={(() => {
                const fiables = porCurso.filter((c) => c.nfb >= 10);
                return fiables.length > 1 ? <>Mejor calificada: <b>{fiables[0].nombre}</b> ({fmt(fiables[0].sat, 2)}/5). Para revisar: <b>{fiables[fiables.length - 1].nombre}</b> ({fmt(fiables[fiables.length - 1].sat, 2)}/5). Con menos de 10 respuestas se muestra en gris claro. Clic en una fila para filtrar.</> : "Clic en una fila para filtrar.";
              })()}
              tabla={[["Temática", "Ciclo", "Asistencias", "Satisfacción", "Utilidad", "Recuerda a 3 meses"], ...porCurso.map((c) => [c.nombre, String(c.ciclo), fmt(c.asis), fmt(c.sat, 2), fmt(c.util, 2), `${fmt(c.recuerda)} %`])]}>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs font-bold tracking-wider text-tinta-suave uppercase">
                    <tr>
                      <th className="py-2 pr-3 font-medium">Temática</th>
                      <th className="py-2 pr-3 font-medium">Ciclo</th>
                      <th className="py-2 pr-3 text-right font-medium">Asistencias</th>
                      <th className="py-2 pr-3 text-right font-medium">Respuestas</th>
                      <th className="w-1/4 py-2 pr-3 font-medium">Satisfacción (1–5)</th>
                      <th className="py-2 pr-3 text-right font-medium">Recuerda a 3 meses</th>
                    </tr>
                  </thead>
                  <tbody>
                    {porCurso.map((c, n) => {
                      const activo = f.cursos.includes(c.i);
                      return (
                        <tr key={c.id} onClick={() => set({ cursos: alternar(f.cursos, c.i) })}
                          className={`cursor-pointer border-t border-linea hover:bg-lucero-claro ${activo ? "bg-lucero-claro" : ""}`}>
                          <td className="py-2 pr-3 font-medium">{c.nombre}</td>
                          <td className="py-2 pr-3"><span className="rounded-full bg-arena px-2 py-0.5 text-xs font-bold">{c.ciclo}</span></td>
                          <td className="py-2 pr-3 text-right tabular-nums">{fmt(c.asis)}</td>
                          <td className={`py-2 pr-3 text-right tabular-nums ${c.nfb < 10 ? "text-tinta-suave" : ""}`}>{fmt(c.nfb)}</td>
                          <td className={`py-2 pr-3 ${c.nfb < 10 ? "opacity-50" : ""}`}>
                            <div className="flex items-center gap-2">
                              <div className="h-2.5 flex-1 rounded-r-[4px] bg-arena">
                                <div className="h-full rounded-r-[4px]" style={{ width: `${Math.max(0, ((c.sat || 1) - 1) / 4) * 100}%`, background: n === 0 || activo ? T.rojo : T.apagado }} />
                              </div>
                              <span className="w-9 text-right tabular-nums">{fmt(c.sat, 2)}</span>
                            </div>
                          </td>
                          <td className="py-2 pr-3 text-right tabular-nums">{c.nrec >= 5 ? `${fmt(c.recuerda)} %` : "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Tarjeta>
            <div className="grid gap-x-10 gap-y-12 lg:grid-cols-[1.6fr_1fr]">
              <Tarjeta titulo={calor.porEntidad ? "Asistencias por entidad y mes" : "Asistencias por sector y mes"} lectura={`Clic en un ${calor.porEntidad ? "entidad" : "sector"} para filtrar. Se ven los meses sin oferta y los picos.`} sim={sim}
                tabla={[["", ...mesesConDatos.map((m) => MESES[m])], ...calor.filas.map((r, i) => [r.etiqueta, ...calor.valores[i].map((v) => fmt(v))])]}>
                <MapaCalor filas={calor.filas} meses={mesesConDatos} valores={calor.valores}
                  activa={(c) => (calor.porEntidad ? f.entidades.includes(D.entidades[Number(c)].id) : f.sectores.includes(c))}
                  onFila={(c) => (calor.porEntidad ? set({ entidades: alternar(f.entidades, D.entidades[Number(c)].id) }) : set({ sectores: alternar(f.sectores, c) }))} />
              </Tarjeta>
              <Tarjeta titulo="Por modalidad" lectura="Clic para filtrar." sim={sim}>
                <BarrasH anchoEtiqueta="50%" onClick={(m) => set({ modalidades: alternar(f.modalidades, Number(m)) })}
                  items={NOMBRE_MODALIDAD.map((m, i) => {
                    const v = semanal[i].reduce((a, b) => a + b, 0);
                    const total = semanal.flat().reduce((a, b) => a + b, 0);
                    return { clave: i, etiqueta: m, valor: v, texto: `${fmt(pct(v, total))} %`, color: T.modalidad[i], activo: f.modalidades.includes(i), tip: <>{m}: {fmt(v)} asistencias</> };
                  })} />
                <h4 className="mt-6 border-t border-linea pt-4 font-display text-base font-semibold">Por ciclo</h4>
                <BarrasH anchoEtiqueta="50%" onClick={(c) => set({ ciclos: alternar(f.ciclos, Number(c)) })}
                  items={[1, 2, 3].map((c) => {
                    const v = asisOk.filter((a) => D.cursos[a[3]].ciclo === c).length;
                    return { clave: c, etiqueta: ["Ciclo 1 · inicial", "Ciclo 2 · avanzado", "Ciclo 3 · intensivo"][c - 1], valor: v, texto: fmt(v), activo: f.ciclos.includes(c), color: f.ciclos.includes(c) ? T.rojo : T.grisDato };
                  })} />
              </Tarjeta>
            </div>
            <Tarjeta titulo="Lo que dicen los servidores" sim={sim}
              lectura={`Comentarios del final de cada sesión en ${D.anio}, agrupados por Lucero (IA) en temas y acciones para el diseño de las próximas clases. Todo el Distrito; no aplica los filtros.`}>
              <LoQueDicen anio={D.anio} />
            </Tarjeta>
          </div>
        )}

        {tab === "ciudadania" && (
          <div className="mt-8 space-y-12">
            <Tarjeta titulo={`Metas del piloto: real vs. meta · ${D.anio}`} sim={sim} tabla={metas ? filasMetas(metas) : undefined}
              lectura="Todo el Distrito; no aplica los filtros de arriba. Pasa el mouse por una fila para ver cómo se calcula.">
              {metas ? <TablaMetas metas={metas} tendencias={tendencias} /> : (
                <p className="rounded-2xl bg-ladrillo-claro p-4 text-sm text-ladrillo-oscuro">
                  Falta la migración de indicadores. Corre <code className="font-mono">docker compose exec -T db psql -U confia -d confia &lt; db/007_indicadores.sql</code> y recarga.
                </p>
              )}
            </Tarjeta>
            <PilotoVsControl datos={pilotoControl} />
            <p className="pt-2 text-xs font-bold tracking-wider text-tinta-suave uppercase">Con los filtros de arriba</p>
            <div className="grid gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
              <Indicador titulo="Uso activo mensual" valor={pct(k.activos, k.acceso)} meta={45} detalle={`${fmt(k.activos)} de ${fmt(k.acceso)} con acceso (entidades piloto)`} />
              <Indicador titulo="Recuerdan lo aprendido a 3 meses" valor={recordacion.pct} meta={70} detalle={`${fmt(recordacion.n)} respuestas`} />
              <Indicador titulo="Cuidadores recurrentes" valor={pct(k.rec, k.cert)} detalle={`${fmt(k.rec)} de ${fmt(k.cert)} certificados ya lo estaban antes`} />
              <Indicador titulo="Calificaciones 1–3 (QR)" valor={pct(qr.tot.bajo[1], qr.tot.n[1])} invertido
                detalle={`con certificado vs. ${fmt(pct(qr.tot.bajo[0], qr.tot.n[0]), 1)} % sin certificado · ${fmt(qr.tot.n[0] + qr.tot.n[1])} calificaciones`} />
            </div>
            <div className="grid gap-x-10 gap-y-12 lg:grid-cols-2">
              <Tarjeta titulo="Calificaciones 1–3 por mes (QR por servidor)" sim={sim}
                lectura="Quien se certifica puede ser más comprometido de entrada: la comparación fuerte es la misma persona antes y después (METRICAS.md §3.2)."
                tabla={[["Mes", "Con certificado", "Sin certificado", "No resuelto con cert.", "No resuelto sin cert."], ...qr.meses.map((m) => { const x = qr.m.get(m)!; return [MESES[m], `${fmt(pct(x.bajo[1], x.n[1]), 1)} %`, `${fmt(pct(x.bajo[0], x.n[0]), 1)} %`, `${fmt(pct(x.nores[1], x.n[1]), 1)} %`, `${fmt(pct(x.nores[0], x.n[0]), 1)} %`]; })]}>
                <LineasMes meses={qr.meses} sufijo=" %" series={[
                  { nombre: "sin certificado", color: T.modalidad[2], valores: qr.meses.map((m) => { const x = qr.m.get(m)!; return pct(x.bajo[0], x.n[0]); }) },
                  { nombre: "con certificado", color: T.rojo, valores: qr.meses.map((m) => { const x = qr.m.get(m)!; return pct(x.bajo[1], x.n[1]); }) },
                ]} />
              </Tarjeta>
              <Tarjeta titulo="Línea base ciudadana por canal" real
                lectura="Encuestas actuales, 1 sep – 11 dic 2026, antes de Confía. Aplican los filtros de sector, entidad y canal."
                tabla={[["Canal", "Respuestas", "Trato", "% trato 1–3", "% no resuelto", "% recomendaría"], ...lineaBase.porCanal.map(([c, v]) => [NOMBRE_CANAL[c] ?? c, fmt(v.n), fmt(v.nt ? v.st / v.nt : NaN, 2), `${fmt(pct(v.bajo, v.n), 1)} %`, `${fmt(pct(v.nores, v.n), 1)} %`, `${fmt(pct(v.rec, v.n), 1)} %`])]}>
                <BarrasH anchoEtiqueta="45%" max={50}
                  items={lineaBase.porCanal.map(([c, v]) => ({
                    clave: c, etiqueta: NOMBRE_CANAL[c] ?? c, sub: `${fmt(v.n)} respuestas${v.nt ? ` · trato ${fmt(v.st / v.nt, 2)}/5` : ""}`,
                    valor: pct(v.nores, v.n), texto: `${fmt(pct(v.nores, v.n), 1)} %`, color: T.grisDato,
                    tip: <>{NOMBRE_CANAL[c]}: {fmt(pct(v.nores, v.n), 1)} % no resuelto · {fmt(pct(v.bajo, v.n), 1)} % trato 1–3 · {fmt(pct(v.rec, v.n), 1)} % recomendaría</>,
                  }))} />
                <p className="mt-1 text-xs text-tinta-suave">% no resuelto. El trato presencial casi no tiene margen (efecto techo): el cambio se ve en lo no resuelto y en las colas.</p>
                <h4 className="mt-6 border-t border-linea pt-4 font-display text-base font-semibold">Dónde más se queda sin resolver (≥ 30 respuestas)</h4>
                <BarrasH anchoEtiqueta="55%"
                  items={lineaBase.peores.map((p, i) => ({
                    clave: p.nombre + p.canal, etiqueta: p.nombre, sub: NOMBRE_CANAL[p.canal], valor: p.pct, texto: `${fmt(p.pct, 1)} %`,
                    color: i === 0 ? T.rojo : T.apagado, tip: <>{p.nombre} · {NOMBRE_CANAL[p.canal]}: {fmt(p.pct, 1)} % no resuelto de {fmt(p.n)} respuestas</>,
                  }))} />
              </Tarjeta>
            </div>
            <Tarjeta titulo="Lo que dice la ciudadanía: por qué no se resolvió" real
              lectura={<>Razón que da la persona cuando su trámite no se resolvió ({fmt(lineaBase.totalRazones)} respuestas con razón). Aplican los filtros de sector, entidad y canal. Estas situaciones son la materia prima de los casos de práctica de Lucero.</>}
              tabla={[["Entidad", "Respuestas con razón", "Razón más frecuente", "% de sus razones"], ...lineaBase.razonPorEntidad.map((x) => [x.nombre, fmt(x.total), x.razon, `${fmt(x.pct, 0)} %`])]}>
              <div className="grid gap-6 lg:grid-cols-2">
                <div>
                  <h4 className="mb-1 font-display text-base font-semibold">Razones</h4>
                  <BarrasH anchoEtiqueta="68%" max={100}
                    items={lineaBase.razones.map((x, i) => ({
                      clave: x.razon, etiqueta: x.razon, valor: x.pct, texto: `${fmt(x.pct, 0)} %`, color: i === 0 ? T.rojo : T.grisDato,
                      tip: <>{x.razon}<br />{fmt(x.n)} respuestas · {fmt(x.pct, 1)} %</>,
                    }))} />
                </div>
                <div>
                  <h4 className="mb-1 font-display text-base font-semibold">Razón principal por entidad (≥ 10 respuestas)</h4>
                  {lineaBase.razonPorEntidad.length ? (
                    <ul className="max-h-80 divide-y divide-linea overflow-auto text-sm">
                      {lineaBase.razonPorEntidad.slice(0, 12).map((x) => (
                        <li key={x.nombre} className="py-2">
                          <p className="font-bold leading-snug">{x.nombre}</p>
                          <p className="text-xs text-tinta-suave">{x.razon} · {fmt(x.pct, 0)} % de {fmt(x.total)}</p>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="text-sm text-tinta-suave">Ninguna entidad con 10 o más respuestas en esta selección.</p>}
                </div>
              </div>
            </Tarjeta>
          </div>
        )}

        <p className="mt-12 border-t border-linea pt-4 text-xs text-tinta-suave">
          Actualizado el {fechaHora(D.actualizado)}.
          {sim && " Entrenamiento, QR y uso: datos simulados para la demostración (etl/simular_piloto.py)."} Línea base ciudadana: encuestas reales de la Secretaría General.
        </p>
      </main>
    </div>
  );
}

// ---------- Piezas ----------

function embudo(k: { planta: number; entrenados: number; una: number; tres: number; cert: number }) {
  return [
    { etapa: "Atienden a la ciudadanía", n: k.planta },
    { etapa: "Empezaron Fundamentos o su ruta", n: k.entrenados },
    { etapa: "A un paso o más", n: k.entrenados - k.una },
    { etapa: "Cumplen los requisitos", n: k.tres },
    { etapa: "Diploma emitido", n: k.cert },
  ];
}

function Kpi({ etiqueta, valor, detalle, href, accion, acento }: { etiqueta: string; valor: number; detalle: string; href: string; accion: string; acento?: boolean }) {
  return (
    <Link href={href} className={`group flex flex-col border-l px-5 transition hover:border-ladrillo ${acento ? "border-ladrillo" : "border-linea"}`}>
      <p className={`font-display text-5xl leading-none font-normal ${acento ? "text-ladrillo" : ""}`}>{fmt(valor)}</p>
      <p className="mt-2 text-[15px] leading-snug">{etiqueta}</p>
      <p className="mt-1 text-sm text-tinta-suave">{detalle}</p>
      <p className="mt-auto pt-3 text-sm font-bold text-ladrillo group-hover:underline">{accion} →</p>
    </Link>
  );
}

// Sobre lucero y curuba el ícono va en tinta; sobre cerro y ladrillo, en blanco.
const ESTADOS: Record<EstadoMeta, { color: string; trazo: string; texto: string; icono: string }> = {
  cumple: { color: T.estado.cumple, trazo: T.superficie, texto: "Cumple", icono: "M3 6.5l2 2L9 4" },
  cerca: { color: T.estado.cerca, trazo: T.tinta, texto: "Se cierra con quienes están a un paso", icono: "M6 3v3.5M6 8.6v.1" },
  riesgo: { color: T.estado.riesgo, trazo: T.tinta, texto: "En riesgo", icono: "M6 3v3.5M6 8.6v.1" },
  critico: { color: T.estado.critico, trazo: T.superficie, texto: "Crítico", icono: "M3.8 3.8l4.4 4.4M8.2 3.8L3.8 8.2" },
};

export function Estado({ estado }: { estado: EstadoMeta }) {
  const e = ESTADOS[estado];
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-tinta">
      <svg viewBox="0 0 12 12" className="size-3.5 shrink-0" aria-hidden>
        <circle cx="6" cy="6" r="6" fill={e.color} />
        <path d={e.icono} fill="none" stroke={e.trazo} strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      {e.texto}
    </span>
  );
}

function Leyenda({ sel, onClick }: { sel: number[]; onClick: (m: number) => void }) {
  return (
    <div className="mb-2 flex flex-wrap gap-2">
      {NOMBRE_MODALIDAD.map((m, i) => {
        const on = !sel.length || sel.includes(i);
        return (
          <button key={m} type="button" onClick={() => onClick(i)} aria-pressed={sel.includes(i)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition ${on ? "bg-arena text-tinta" : "text-tinta-suave line-through opacity-60"} hover:bg-linea`}>
            <span className="inline-block size-2.5 rounded-sm" style={{ background: T.modalidad[i] }} />
            {m}
          </button>
        );
      })}
    </div>
  );
}

function Indicador({ titulo, valor, meta, detalle, invertido }: { titulo: string; valor: number; meta?: number; detalle: string; invertido?: boolean }) {
  const llega = meta !== undefined && Number.isFinite(valor) && valor >= meta;
  return (
    <div className="flex flex-col border-l border-linea px-5">
      <p className="font-display text-5xl leading-none font-normal">{fmt(valor, 1)} %</p>
      <p className="mt-2 text-[15px] leading-snug">{titulo}</p>
      <p className="mt-1 text-xs text-tinta-suave">{detalle}</p>
      {meta !== undefined && (
        <>
          <div className="relative mt-3 h-2 rounded-full bg-arena">
            <div className="h-full rounded-full" style={{ width: `${Math.min(100, valor || 0)}%`, background: T.rojo }} />
            <div className="absolute -inset-y-1 border-l-2 border-dashed border-cerro" style={{ left: `${meta}%` }} />
          </div>
          <p className="mt-1.5 text-xs">{llega ? <Estado estado="cumple" /> : <span className="text-tinta-suave">Meta del piloto: {meta} %</span>}</p>
        </>
      )}
      {invertido && <p className="mt-3 text-xs text-tinta-suave">Menos es mejor. Meta: −20 % frente a puntos de control.</p>}
    </div>
  );
}

type FilaEnt = ReturnType<typeof diagnosticoEntidad> & {
  id: number; nombre: string; sector: string; planta: number; entrenados: number; meta: number; certificados: number;
  listos_sin_emitir: number; a_un_paso: number; pct: number;
};

function TablaEntidades({ filas, anio, seleccion, onFiltrar, sim }: { filas: FilaEnt[]; anio: number; seleccion: number[]; onFiltrar: (id: number) => void; sim: boolean }) {
  const { mostrar, ocultar } = useTip();
  const [q, setQ] = useState("");
  const [orden, setOrden] = useState<{ col: keyof FilaEnt; asc: boolean }>({ col: "pct", asc: true });
  const [estados, setEstados] = useState<EstadoMeta[]>([]);
  const visibles = filas
    .filter((x) => !q || x.nombre.toLowerCase().includes(q.toLowerCase()) || x.sector.toLowerCase().includes(q.toLowerCase()))
    .filter((x) => !estados.length || estados.includes(x.estado))
    .sort((a, b) => {
      const va = a[orden.col], vb = b[orden.col];
      const c = typeof va === "number" && typeof vb === "number" ? va - vb : String(va).localeCompare(String(vb));
      return orden.asc ? c : -c;
    });
  const maxPct = Math.max(20, ...filas.map((x) => x.pct || 0));
  const th = (col: keyof FilaEnt, children: React.ReactNode, derecha?: boolean) => (
    <th key={col} className={`py-2 pr-3 font-medium ${derecha ? "text-right" : ""}`}>
      <button type="button" onClick={() => setOrden((o) => ({ col, asc: o.col === col ? !o.asc : true }))} className="inline-flex items-center gap-1 hover:text-tinta">
        {children}{orden.col === col && <span aria-hidden>{orden.asc ? "↑" : "↓"}</span>}
      </button>
    </th>
  );

  return (
    <section className="mt-8 border-t-[3px] border-tinta pt-3.5">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h3 className="mr-auto text-xl font-semibold">Avance de cada entidad hacia el 10 %</h3>
        {sim && <span className="rounded-full border border-dashed border-tinta-suave px-2.5 py-0.5 text-[11px] font-bold text-tinta-suave">simulado</span>}
        {(Object.keys(ESTADOS) as EstadoMeta[]).map((s) => (
          <button key={s} type="button" onClick={() => setEstados((e) => alternar(e, s))} aria-pressed={estados.includes(s)}
            className={`rounded-full px-3 py-1 ${estados.includes(s) ? "bg-lucero-claro ring-1 ring-tinta" : "bg-arena hover:bg-linea"}`}>
            <Estado estado={s} /> <span className="text-xs text-tinta-suave">{filas.filter((x) => x.estado === s).length}</span>
          </button>
        ))}
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar entidad o sector…" aria-label="Buscar entidad"
          className="w-60 rounded-lg border border-linea bg-white px-3 py-2 text-sm outline-none focus:border-tinta" />
      </div>
      <div className="overflow-x-auto" onMouseLeave={ocultar}>
        <table className="w-full text-sm">
          <thead className="text-left text-xs font-bold tracking-wider text-tinta-suave uppercase">
            <tr>
              {th("nombre", "Entidad")}
              {th("pct", "% certificado (meta 10 %)")}
              {th("certificados", "Cert. / meta", true)}
              {th("entrenados", "Entrenados", true)}
              {th("a_un_paso", "A un paso", true)}
              {th("estado", "Estado")}
              <th className="py-2 font-medium">Qué hacer</th>
            </tr>
          </thead>
          <tbody>
            {visibles.map((x) => {
              const activo = seleccion.includes(x.id);
              return (
                <tr key={x.id} className={`border-t border-linea align-middle hover:bg-lucero-claro ${activo ? "bg-lucero-claro" : ""}`}>
                  <td className="max-w-72 py-2.5 pr-3">
                    <Link href={`/entidad/${x.id}?anio=${anio}`} className="font-bold hover:text-ladrillo hover:underline">{x.nombre}</Link>
                    <p className="text-xs text-tinta-suave">{x.sector} · {fmt(x.planta)} atienden</p>
                  </td>
                  <td className="w-56 py-2.5 pr-3">
                    <div className="flex items-center gap-2"
                      onMouseMove={(e) => mostrar(e, <><b>{x.nombre}</b><br />{fmt(x.certificados)} certificados de {fmt(x.planta)} ({fmt(x.pct, 1)} %)<br />Meta: {fmt(x.meta)} · faltan {fmt(x.faltan)}</>)}>
                      <div className="relative h-2.5 flex-1 rounded-r-[4px] bg-arena">
                        <div className="absolute inset-y-0 left-0 rounded-r-[4px]" style={{ width: `${Math.min(100, ((x.pct || 0) / maxPct) * 100)}%`, minWidth: x.pct > 0 ? 3 : 0, background: x.estado === "cumple" ? T.grisDato : T.rojo }} />
                        <div className="absolute -inset-y-1 border-l-2 border-dashed border-cerro" style={{ left: `${(10 / maxPct) * 100}%` }} />
                      </div>
                      <span className="w-12 text-right tabular-nums">{fmt(x.pct, 1)} %</span>
                    </div>
                  </td>
                  <td className="py-2.5 pr-3 text-right tabular-nums">{fmt(x.certificados)} / {fmt(x.meta)}</td>
                  <td className="py-2.5 pr-3 text-right tabular-nums">{fmt(x.entrenados)}</td>
                  <td className="py-2.5 pr-3 text-right tabular-nums">{fmt(x.a_un_paso)}</td>
                  <td className="py-2.5 pr-3"><Estado estado={x.estado} /></td>
                  <td className="py-2.5 text-xs">
                    <span className="text-tinta">{x.accion}</span>
                    <button type="button" onClick={() => onFiltrar(x.id)} className="ml-2 font-semibold text-ladrillo hover:underline">
                      {activo ? "quitar filtro" : "filtrar"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {visibles.length === 0 && (
          <div className="flex items-center justify-center gap-4 py-8">
            <Lucero expresion="pensativa" tamano={56} />
            <p className="text-sm text-tinta-suave">Ninguna entidad coincide.</p>
          </div>
        )}
      </div>
    </section>
  );
}
