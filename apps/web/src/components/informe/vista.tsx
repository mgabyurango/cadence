// Cómo se ve el informe en pantalla (mismo orden que el correo).

import type { InformeContenido } from "@/lib/informes";

export function VistaInforme({ entidad, anio, c, simulado }: { entidad: string; anio: number; c: InformeContenido; simulado?: boolean }) {
  return (
    <article className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-[#E6E6E6]">
      <header className="border-b-[6px] border-[#C4472D] bg-[#FFC233] px-7 py-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#1E2235]/70">Cuidadores de la Confianza · {entidad} · {anio}</p>
        <h2 className="mt-2 text-2xl font-black leading-tight text-[#1E2235]">{c.titular}</h2>
      </header>
      <div className="space-y-6 px-7 py-6 text-[15px] leading-relaxed text-[#1E2235]">
        {simulado && (
          <p className="rounded-lg border border-dashed border-[#55586B] px-3 py-2 text-xs text-[#55586B]">Informe de demostración con datos simulados.</p>
        )}
        <p>{c.saludo}</p>
        <div className="flex items-center gap-5 rounded-2xl bg-[#1E2235] px-6 py-5 text-white">
          <span className="text-5xl font-black text-[#FFC233]">{c.dato_destacado.cifra}</span>
          <span className="text-sm text-white/90">{c.dato_destacado.texto}</span>
        </div>
        <section>
          <h3 className="mb-3 text-sm font-bold uppercase tracking-wider text-[#55586B]">Lo que lograron</h3>
          <ul className="space-y-3">
            {c.logros.map((l) => (
              <li key={l.titulo} className="flex gap-3">
                <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-[#0AAC23] text-xs font-bold text-white" aria-hidden>✓</span>
                <p><b>{l.titulo}.</b> {l.detalle}</p>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h3 className="mb-3 text-sm font-bold uppercase tracking-wider text-[#55586B]">Dónde pueden ganar más</h3>
          <ul className="space-y-4">
            {c.oportunidades.map((o) => (
              <li key={o.titulo} className="flex gap-3">
                <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-[#FFC233] text-xs font-black text-[#1E2235]" aria-hidden>↗</span>
                <div>
                  <p><b>{o.titulo}.</b> {o.detalle}</p>
                  <p className="mt-1 text-sm font-medium text-[#C4472D]">→ {o.accion}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
        <div className="rounded-xl border-l-[5px] border-[#FFC233] bg-[#FFF0C7] px-5 py-4">
          <p className="text-xs font-bold uppercase tracking-wider">Próximo paso</p>
          <p className="mt-1">{c.proximo_paso}</p>
        </div>
        <p>{c.cierre}</p>
        <p className="text-sm text-[#55586B]">Equipo de Cuidadores de la Confianza · Secretaría General · Alcaldía Mayor de Bogotá</p>
      </div>
    </article>
  );
}
