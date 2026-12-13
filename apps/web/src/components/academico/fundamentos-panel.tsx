"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Lucero } from "@/components/lucero";

type Curso = { id: string; nombre: string; categoria: string; taller: boolean };

const CATEGORIA: Record<string, string> = { tecnica: "Técnica", socioemocional: "Socioemocional", estrategica: "Estratégica" };

/**
 * Fundamentos de la Confianza: 7 cursos digitales (80 %) + 2 talleres presenciales de 90 min + evaluación integradora.
 * En la demo, la persona puede marcar aprobaciones como "simulado": así se prueba el flujo sin el curso real.
 */
export function FundamentosPanel({ cursos, aprobados, integradora, diploma }: { cursos: Curso[]; aprobados: string[]; integradora: number | null; diploma: { codigo: string } | null }) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const ok = new Set(aprobados);

  async function enviar(body: object) {
    setOcupado(true);
    const res = await fetch("/api/academico/aprobaciones", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = await res.json();
    setOcupado(false);
    setMsg(res.ok ? (j.diplomaFundamentos ? `¡Diploma Fundamentos emitido! Código ${j.diplomaFundamentos}` : j.puntos ? `+${j.puntos} Luces ⭐` : "Registrado") : j.error);
    router.refresh();
  }

  async function simularTodo() {
    for (const c of cursos) if (!ok.has(c.id)) await enviar(c.taller ? { cursoId: c.id, modalidad: "presencial" } : { cursoId: c.id, puntaje: 0.9 });
    if (integradora === null || integradora < 0.8) await enviar({ integradora: { puntaje: 0.9, erroresCriticos: 0 } });
  }

  return (
    <section className="space-y-4 rounded-2xl border border-[#E6E6E6] bg-white p-5">
      <div>
        <h2 className="text-lg font-semibold">Fundamentos de la Confianza</h2>
        <p className="text-sm text-[#5F5F5F]">
          Base común para todas las personas. Empieza por <b>Conoce tu Distrito</b>; después, el orden es libre. Los dos talleres son presenciales (90 min). Al
          terminar todo y aprobar la evaluación integradora (80 % sin errores críticos) recibes tu diploma y se activa el diagnóstico.
        </p>
      </div>
      <ul className="divide-y divide-[#E6E6E6]">
        {cursos.map((c) => {
          const hecho = ok.has(c.id);
          const bloqueado = c.id !== "F-TEC-01" && !ok.has("F-TEC-01");
          return (
            <li key={c.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
              <span className={`size-5 rounded-full text-center text-xs leading-5 ${hecho ? "bg-[#1D1D1B] text-white" : "border border-[#E6E6E6]"}`}>{hecho ? "✓" : ""}</span>
              <span className="font-medium">{c.nombre}</span>
              <span className="text-xs text-[#5F5F5F]">{CATEGORIA[c.categoria]} · {c.taller ? "Taller presencial 90 min" : "Digital, se aprueba con 80 %"}</span>
              {!hecho && (
                <button disabled={ocupado || bloqueado} title={bloqueado ? "Primero Conoce tu Distrito" : undefined}
                  onClick={() => enviar(c.taller ? { cursoId: c.id, modalidad: "presencial" } : { cursoId: c.id, puntaje: 0.9 })}
                  className="ml-auto rounded-full border border-[#E6E6E6] px-3 py-1 text-xs disabled:opacity-40">
                  Marcar aprobado (demo)
                </button>
              )}
            </li>
          );
        })}
        <li className="flex items-center gap-3 py-2 text-sm">
          <span className={`size-5 rounded-full text-center text-xs leading-5 ${integradora !== null && integradora >= 0.8 ? "bg-[#1D1D1B] text-white" : "border border-[#E6E6E6]"}`}>
            {integradora !== null && integradora >= 0.8 ? "✓" : ""}
          </span>
          <span className="font-medium">Evaluación integradora</span>
          <span className="text-xs text-[#5F5F5F]">Las tres categorías · 80 % sin errores críticos</span>
          {!(integradora !== null && integradora >= 0.8) && (
            <button disabled={ocupado} onClick={() => enviar({ integradora: { puntaje: 0.9, erroresCriticos: 0 } })} className="ml-auto rounded-full border border-[#E6E6E6] px-3 py-1 text-xs disabled:opacity-40">
              Marcar aprobada (demo)
            </button>
          )}
        </li>
      </ul>
      {diploma ? (
        <div className="flex items-center gap-3 rounded-lg bg-[#FFF6CC] p-3 text-sm">
          <Lucero expresion="logro" tamano={56} />
          <p>¡Lo lograste! Diploma Fundamentos de la Confianza · código <b>{diploma.codigo}</b></p>
        </div>
      ) : (
        <button disabled={ocupado} onClick={simularTodo} className="rounded-full bg-[#1D1D1B] px-4 py-2 text-sm font-medium text-white disabled:opacity-40">
          Simular Fundamentos completos (demo)
        </button>
      )}
      {msg && <p className="text-sm">{msg}</p>}
      <p className="text-xs text-[#5F5F5F]">Las aprobaciones de demo quedan guardadas como «simulado». En producción las registra la evaluación o el equipo EHS.</p>
    </section>
  );
}
