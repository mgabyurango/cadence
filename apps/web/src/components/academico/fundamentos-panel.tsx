"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Lucero } from "@/components/lucero";
import { LadrillosFundamentos, Luz } from "@/components/marca/piezas";
import { TEMAS, type Tema } from "@/components/marca/temas";

type Curso = { id: string; nombre: string; categoria: string; taller: boolean };

const ORDEN: Tema[] = ["tecnica", "estrategica", "socioemocional"];

/**
 * Fundamentos de la Confianza: 7 cursos digitales (80 %) + 2 talleres presenciales de 90 min + evaluación integradora.
 * Se dibuja como la pirámide de la marca: un ladrillo por curso y la estrella = evaluación integradora.
 * En la demo, la persona puede marcar aprobaciones como "simulado": así se prueba el flujo sin el curso real.
 */
export function FundamentosPanel({ cursos, aprobados, integradora, diploma }: { cursos: Curso[]; aprobados: string[]; integradora: number | null; diploma: { codigo: string } | null }) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ texto: string; ok: boolean } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const ok = new Set(aprobados);
  const integradoraOk = integradora !== null && integradora >= 0.8;

  const porTema = Object.fromEntries(ORDEN.map((t) => [t, cursos.filter((c) => c.categoria === t)])) as Record<Tema, Curso[]>;
  const conteo = Object.fromEntries(ORDEN.map((t) => [t, porTema[t].filter((c) => ok.has(c.id)).length])) as Record<Tema, number>;
  const hechos = cursos.filter((c) => ok.has(c.id)).length;

  async function enviar(body: object) {
    setOcupado(true);
    const res = await fetch("/api/academico/aprobaciones", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = await res.json();
    setOcupado(false);
    setMsg(
      res.ok
        ? { ok: true, texto: j.diplomaFundamentos ? `¡Diploma Fundamentos emitido! Código ${j.diplomaFundamentos}` : j.puntos ? `+${j.puntos} Luces` : "Registrado" }
        : { ok: false, texto: j.error },
    );
    router.refresh();
  }

  async function simularTodo() {
    for (const c of cursos) if (!ok.has(c.id)) await enviar(c.taller ? { cursoId: c.id, modalidad: "presencial" } : { cursoId: c.id, puntaje: 0.9 });
    if (!integradoraOk) await enviar({ integradora: { puntaje: 0.9, erroresCriticos: 0 } });
  }

  return (
    <section className="space-y-8">
      <div className="flex flex-wrap items-end gap-8">
        <LadrillosFundamentos aprobados={conteo} integradora={integradoraOk} tamano={1.5} />
        <div className="min-w-[240px] flex-1 space-y-2">
          <p className="text-xs font-bold tracking-wider text-ladrillo-oscuro uppercase">Programa 1 · la base</p>
          <h2 className="text-3xl leading-tight font-semibold">Fundamentos de la Confianza</h2>
          <p className="font-display text-5xl leading-none font-normal">
            {hechos} <span className="text-2xl">de {cursos.length} cursos</span>
          </p>
          <p className="text-[15px] leading-relaxed">
            Un ladrillo por curso. Empieza por <b>Conoce tu Distrito</b>; después, el orden es libre. Los dos talleres son presenciales (90 min). Con los 9 y la
            evaluación integradora aprobada (80 % sin errores críticos) se enciende la estrella, recibes tu diploma y se activa el diagnóstico.
          </p>
        </div>
      </div>

      {ORDEN.map((t) => (
        <div key={t}>
          <p className={`border-t-[3px] border-tinta pt-3 text-xs font-bold tracking-wider uppercase ${TEMAS[t].texto}`}>
            {TEMAS[t].nombre} · {conteo[t]} de {porTema[t].length}
          </p>
          <ul>
            {porTema[t].map((c) => {
              const hecho = ok.has(c.id);
              const bloqueado = c.id !== "F-TEC-01" && !ok.has("F-TEC-01");
              return (
                <Fila key={c.id} hecho={hecho} nombre={c.nombre} detalle={c.taller ? "Taller presencial · 90 min" : "Digital · se aprueba con 80 %"}>
                  {!hecho && (
                    <BotonDemo disabled={ocupado || bloqueado} title={bloqueado ? "Primero Conoce tu Distrito" : undefined}
                      onClick={() => enviar(c.taller ? { cursoId: c.id, modalidad: "presencial" } : { cursoId: c.id, puntaje: 0.9 })} />
                  )}
                </Fila>
              );
            })}
          </ul>
        </div>
      ))}

      <div>
        <p className="border-t-[3px] border-tinta pt-3 text-xs font-bold tracking-wider text-tinta-suave uppercase">La estrella</p>
        <ul>
          <Fila hecho={integradoraOk} nombre="Evaluación integradora" detalle="Las tres temáticas · 80 % sin errores críticos">
            {!integradoraOk && <BotonDemo disabled={ocupado} onClick={() => enviar({ integradora: { puntaje: 0.9, erroresCriticos: 0 } })} texto="Marcar aprobada (demo)" />}
          </Fila>
        </ul>
      </div>

      {diploma ? (
        <div className="flex items-center gap-4 rounded-3xl bg-lucero-claro px-6 py-5">
          <Lucero expresion="logro" tamano={72} />
          <div>
            <p className="font-display text-2xl font-semibold">¡Lo lograste!</p>
            <p>Diploma Fundamentos de la Confianza · código <b>{diploma.codigo}</b></p>
          </div>
        </div>
      ) : (
        <button disabled={ocupado} onClick={simularTodo} className="rounded-full bg-arena px-5 py-3 font-display text-[15px] font-semibold hover:bg-linea disabled:opacity-40">
          Simular Fundamentos completos (demo)
        </button>
      )}
      {msg && (
        <p className="flex items-center gap-3 text-[15px]">
          <Lucero expresion={msg.ok ? (msg.texto.startsWith("¡Diploma") ? "logro" : "celebrando") : "confundida"} tamano={48} />
          {msg.texto}
          {msg.ok && msg.texto.includes("Luces") && <Luz />}
        </p>
      )}
      <p className="text-xs text-tinta-suave">Las aprobaciones de demo quedan guardadas como «simulado». En producción las registra la evaluación o el equipo EHS.</p>
    </section>
  );
}

function Fila({ hecho, nombre, detalle, children }: { hecho: boolean; nombre: string; detalle: string; children?: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-3 border-b border-linea py-3">
      <span aria-hidden="true" className={`h-4 w-9 shrink-0 rounded-md ${hecho ? "bg-ladrillo" : "border-2 border-dashed border-ladrillo"}`} />
      <span className="font-display text-lg font-semibold">{nombre}</span>
      <span className="text-sm text-tinta-suave">{detalle}</span>
      {hecho ? <span className="ml-auto rounded-full bg-cerro-claro px-3 py-1 text-xs font-bold text-cerro-oscuro">Aprobado</span> : <span className="ml-auto">{children}</span>}
    </li>
  );
}

function BotonDemo({ texto = "Marcar aprobado (demo)", ...props }: { texto?: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...props} className="rounded-full bg-arena px-3.5 py-1.5 text-xs font-bold hover:bg-linea disabled:opacity-40">
      {texto}
    </button>
  );
}
