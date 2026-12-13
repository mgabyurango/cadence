// Cómo se ve el informe en pantalla (mismo orden que el correo).

import { Lucero } from "@/components/lucero";
import type { InformeContenido } from "@/lib/informes";
import { EnviarWhatsapp } from "@/components/whatsapp";

export function VistaInforme({ entidad, anio, c, simulado }: { entidad: string; anio: number; c: InformeContenido; simulado?: boolean }) {
  return (
    <article className="overflow-hidden rounded-3xl bg-white">
      <header className="relative flex items-end justify-between gap-4 bg-lucero px-7 pt-6 pb-5">
        <div>
          <p className="text-[11px] font-bold tracking-wider text-tinta uppercase">Cuidadores de la Confianza · {entidad} · {anio}</p>
          <h2 className="mt-2 text-2xl leading-tight font-semibold text-tinta">{c.titular}</h2>
        </div>
        <Lucero expresion="motivada" tamano={84} className="-mb-2 shrink-0" />
      </header>
      <div className="space-y-7 px-7 py-6 text-[15px] leading-relaxed text-tinta">
        {simulado && (
          <p className="inline-flex rounded-full border border-dashed border-tinta-suave px-3 py-1 text-xs font-bold text-tinta-suave">Informe de demostración con datos simulados.</p>
        )}
        <p>{c.saludo}</p>
        <div className="flex flex-col gap-2 border-l border-linea px-5">
          <span className="font-display text-5xl leading-none font-normal text-ladrillo">{c.dato_destacado.cifra}</span>
          <span className="text-[15px] leading-snug">{c.dato_destacado.texto}</span>
        </div>
        <section className="border-t-[3px] border-tinta pt-3.5">
          <h3 className="mb-3 font-sans text-xs font-bold tracking-wider text-tinta-suave uppercase">Lo que lograron</h3>
          <ul className="space-y-3">
            {c.logros.map((l) => (
              <li key={l.titulo} className="flex gap-3">
                <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-cerro text-xs font-bold text-white" aria-hidden>✓</span>
                <p><b>{l.titulo}.</b> {l.detalle}</p>
              </li>
            ))}
          </ul>
        </section>
        <section className="border-t-[3px] border-tinta pt-3.5">
          <h3 className="mb-3 font-sans text-xs font-bold tracking-wider text-tinta-suave uppercase">Dónde pueden ganar más</h3>
          <ul className="space-y-4">
            {c.oportunidades.map((o) => (
              <li key={o.titulo} className="flex gap-3">
                <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-lucero text-xs font-bold text-tinta" aria-hidden>↗</span>
                <div>
                  <p><b>{o.titulo}.</b> {o.detalle}</p>
                  <p className="mt-1 text-sm font-bold text-ladrillo">→ {o.accion}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
        <div className="rounded-2xl bg-lucero-claro px-5 py-4">
          <p className="text-xs font-bold tracking-wider uppercase">Próximo paso</p>
          <p className="mt-1">{c.proximo_paso}</p>
        </div>
        <p>{c.cierre}</p>
        <p className="border-t border-linea pt-4 text-sm text-tinta-suave">Equipo de Cuidadores de la Confianza · Secretaría General · Alcaldía Mayor de Bogotá</p>
        {c.texto_whatsapp && (
          <div className="flex flex-wrap items-center gap-3">
            <EnviarWhatsapp texto={c.texto_whatsapp} />
            <span className="text-sm text-tinta-suave">Abre WhatsApp con el mensaje corto del informe para el grupo de la entidad.</span>
          </div>
        )}
      </div>
    </article>
  );
}
