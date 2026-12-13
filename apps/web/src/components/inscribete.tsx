import Link from "next/link";
import { Lucero } from "@/components/lucero";
import { enlaceSimulado, type SesionAbierta } from "@/lib/cursos";
import { diaHora } from "@/lib/formato";

export const MODALIDAD: Record<string, string> = {
  presencial: "Presencial",
  virtual_sincronica: "Virtual en vivo",
  virtual_asincronica: "Virtual a tu ritmo",
};

/** Una sesión de la oferta: mismo formato que ElementoLista (línea arriba, etiqueta, título) con su botón de inscripción. */
export function SesionOferta({ s }: { s: SesionAbierta }) {
  const lleno = s.cupo !== null && s.inscritos >= s.cupo;
  return (
    <div className="flex flex-col gap-2 border-t-[3px] border-tinta pt-3.5">
      <p className="text-xs font-bold tracking-wider text-tinta-suave uppercase">
        {MODALIDAD[s.modalidad] ?? s.modalidad}{s.anfitriona ? ` · ${s.anfitriona}` : ""}
      </p>
      <p className="font-display text-xl leading-snug font-semibold">{s.curso}</p>
      <p className="text-sm text-tinta-suave first-letter:uppercase">
        {diaHora(s.inicio)}{s.duracion_min ? ` · ${s.duracion_min} min` : ""}
        {s.cupo !== null ? ` · ${Math.max(0, s.cupo - s.inscritos)} cupos` : ""}
      </p>
      {s.inscrita ? (
        <p className="text-sm font-bold text-cerro-oscuro">Ya te inscribiste a esta sesión</p>
      ) : s.inscripcion_url && !lleno ? (
        <a
          href={s.inscripcion_url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 self-start rounded-full bg-ladrillo px-4 py-2 font-display text-sm font-semibold text-white hover:bg-ladrillo-oscuro"
        >
          Inscribirme <span aria-hidden="true">↗</span>
          {enlaceSimulado(s.inscripcion_url) && <span className="font-sans text-xs font-normal">(enlace simulado)</span>}
        </a>
      ) : (
        <p className="text-sm text-tinta-suave">{lleno ? "Sin cupos" : "Inscripción con tu enlace de entidad"}</p>
      )}
    </div>
  );
}

/** Ventanita fija del inicio: la oferta de cursos activa. No se cierra. */
export function Inscribete({ sesiones }: { sesiones: SesionAbierta[] }) {
  return (
    <section aria-labelledby="inscribete" className="space-y-6 rounded-3xl bg-white px-6 py-7 sm:px-8">
      <div className="flex flex-wrap items-center gap-4">
        <Lucero expresion="estudiando" tamano={64} />
        <div className="min-w-[220px] flex-1 space-y-1">
          <h2 id="inscribete" className="text-2xl font-semibold sm:text-3xl">Inscríbete a un curso</h2>
          <p className="text-tinta-suave">Estas son las próximas sesiones abiertas. Escoge una y separa tu cupo.</p>
        </div>
        <Link href="/servidor/cursos" className="font-bold text-ladrillo hover:underline">Ver toda la oferta →</Link>
      </div>
      {sesiones.length > 0 ? (
        <div className="grid gap-x-8 gap-y-6 [grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]">
          {sesiones.map((s) => <SesionOferta key={s.id} s={s} />)}
        </div>
      ) : (
        <p className="text-[15px]">Por ahora no hay sesiones abiertas. Lucero te avisa cuando salgan nuevas.</p>
      )}
    </section>
  );
}
