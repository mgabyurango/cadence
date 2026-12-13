"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Lucero } from "@/components/lucero";

type Familia = { id: string; nombre: string };
type Propuesta = {
  familia_principal: string;
  secundarias: string[];
  justificacion: string;
  ejes_modelo: string[];
  objetivos_observables: string[];
  criterio_aprobacion: string;
  posibles_duplicados: string[];
  dudas: string[];
};

const FORMATOS = [
  ["gamificada", "Curso gamificado (2 UA)", 2],
  ["microcurso", "Microcurso (1 UA)", 1],
  ["curso_profundo", "Curso profundo (3 UA)", 3],
  ["taller", "Taller experiencial (2 UA)", 2],
  ["laboratorio", "Laboratorio (2 UA)", 2],
  ["voz_experta", "Voz Experta con reflexión (1 UA)", 1],
  ["historia", "Historia que Inspira con reflexión (1 UA)", 1],
  ["discusion", "Discusión colectiva evaluable (1 UA)", 1],
] as const;

/** Crear un curso: el agente propone, la persona del equipo EHS revisa y guarda en validación. */
export function NuevoCursoEhs({ familias }: { familias: Familia[] }) {
  const router = useRouter();
  const [nombre, setNombre] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [p, setP] = useState<Propuesta | null>(null);
  const [dupRegla, setDupRegla] = useState<{ nombre: string; similitud: number }[]>([]);
  const [familia, setFamilia] = useState("");
  const [secundarias, setSecundarias] = useState<string[]>([]);
  const [formato, setFormato] = useState<string>("gamificada");
  const [objetivos, setObjetivos] = useState("");
  const [criterio, setCriterio] = useState("");
  const [justUa, setJustUa] = useState("");
  const [fuenteDoc, setFuenteDoc] = useState("");
  const [fuenteUbic, setFuenteUbic] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const insp = formato === "voz_experta" || formato === "historia";
  const ua = FORMATOS.find((f) => f[0] === formato)?.[2] ?? 1;

  async function proponer() {
    setOcupado(true);
    setMsg(null);
    const res = await fetch("/api/academico/catalogo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "proponer", nombre, descripcion }) });
    const j = await res.json();
    setOcupado(false);
    setDupRegla(j.duplicadosRegla ?? []);
    if (!j.ok) return setMsg(j.error);
    setP(j.propuesta);
    setFamilia(j.propuesta.familia_principal);
    setSecundarias(j.propuesta.secundarias);
    setObjetivos(j.propuesta.objetivos_observables.join("\n"));
    setCriterio(j.propuesta.criterio_aprobacion);
  }

  async function guardar() {
    setOcupado(true);
    const curso = {
      nombre,
      programa: insp ? "miercoles" : "cultivando",
      familia_id: familia || null,
      secundarias,
      formato,
      modalidades: formato === "taller" ? ["presencial"] : insp ? ["presencial", "virtual_sincronica"] : ["virtual_asincronica"],
      ua,
      justificacion_ua: justUa,
      inspiracion: insp,
      objetivos,
      contenidos: descripcion,
      criterio_aprobacion: criterio,
      fuentes: fuenteDoc ? [{ documento: fuenteDoc, ubicacion: fuenteUbic, verificado: false }] : [],
    };
    const res = await fetch("/api/academico/catalogo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "crear", curso }) });
    const j = await res.json();
    setOcupado(false);
    setMsg(res.ok ? `Guardado en validación con ID ${j.id}` : j.error);
    if (res.ok) {
      setP(null);
      setNombre("");
      setDescripcion("");
      router.refresh();
    }
  }

  const input = "w-full rounded-lg border border-[#E6E6E6] p-2 text-sm";
  return (
    <section className="space-y-3 rounded-2xl border border-[#E6E6E6] bg-white p-5">
      <div className="flex items-center gap-3">
        <Lucero expresion={ocupado && !p ? "concentrada" : "estudiando"} tamano={48} />
        <h2 className="font-semibold">Nuevo curso</h2>
      </div>
      <input className={input} placeholder="Nombre del curso" value={nombre} onChange={(e) => setNombre(e.target.value)} />
      <textarea className={input} rows={3} placeholder="De qué trata: contenidos, a quién va dirigido, de qué necesidad sale" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
      <button disabled={ocupado || !nombre || !descripcion} onClick={proponer} className="rounded-full bg-[#1E2235] px-4 py-2 text-sm font-medium text-white disabled:opacity-40">
        {ocupado && !p ? "Lucero está clasificando…" : "Proponer clasificación con el agente"}
      </button>
      {dupRegla.length > 0 && <p className="rounded-lg bg-[#FFF0C7] p-2 text-xs">Posible duplicado por nombre: {dupRegla.map((d) => d.nombre).join(" · ")}</p>}

      {p && (
        <div className="space-y-3 border-t border-[#E6E6E6] pt-3 text-sm">
          <p className="text-xs text-[#55586B]">Propuesta del agente. Revísala y corrige lo que haga falta: nada se publica sin tu validación.</p>
          <p><b>Por qué:</b> {p.justificacion}</p>
          {p.posibles_duplicados.length > 0 && <p className="text-[#C4472D]">El agente ve parecido con: {p.posibles_duplicados.join(" · ")}</p>}
          {p.dudas.length > 0 && <p className="text-[#55586B]">Pendiente de validar: {p.dudas.join(" · ")}</p>}
          <label className="block">Familia principal
            <select className={input} value={familia} onChange={(e) => setFamilia(e.target.value)}>
              <option value="">Sin familia (solo experiencias)</option>
              {familias.map((f) => <option key={f.id} value={f.id}>{f.id} · {f.nombre}</option>)}
            </select>
          </label>
          <p>Secundarias: {secundarias.length ? secundarias.join(", ") : "ninguna"}</p>
          <label className="block">Formato
            <select className={input} value={formato} onChange={(e) => setFormato(e.target.value)}>
              {FORMATOS.map(([id, t]) => <option key={id} value={id}>{t}</option>)}
            </select>
          </label>
          <label className="block">Justificación de las UA
            <input className={input} value={justUa} onChange={(e) => setJustUa(e.target.value)} placeholder="Profundidad, complejidad y evidencia que se exige" />
          </label>
          <label className="block">Objetivos observables (uno por línea)
            <textarea className={input} rows={3} value={objetivos} onChange={(e) => setObjetivos(e.target.value)} />
          </label>
          <label className="block">Criterio de aprobación
            <input className={input} value={criterio} onChange={(e) => setCriterio(e.target.value)} />
          </label>
          <div className="grid gap-2 sm:grid-cols-2">
            <input className={input} placeholder="Fuente: documento" value={fuenteDoc} onChange={(e) => setFuenteDoc(e.target.value)} />
            <input className={input} placeholder="Ubicación exacta (hoja, fila, capítulo)" value={fuenteUbic} onChange={(e) => setFuenteUbic(e.target.value)} />
          </div>
          <button disabled={ocupado} onClick={guardar} className="rounded-full bg-[#C4472D] px-4 py-2 font-semibold text-white disabled:opacity-40">Guardar en validación</button>
        </div>
      )}
      {msg && <p className="text-sm">{msg}</p>}
    </section>
  );
}

export function BotonPublicar({ id, faltan }: { id: string; faltan: string[] }) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  if (faltan.length) return <span className="text-xs text-[#55586B]">Falta: {faltan.join(", ")}</span>;
  return (
    <span>
      <button
        onClick={async () => {
          const res = await fetch("/api/academico/catalogo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "publicar", id }) });
          const j = await res.json();
          setMsg(res.ok ? "Publicado" : j.error);
          router.refresh();
        }}
        className="rounded-full border border-[#1E2235] px-3 py-1 text-xs font-medium"
      >
        Validar y publicar
      </button>
      {msg && <span className="ml-2 text-xs">{msg}</span>}
    </span>
  );
}
