"use client";

// Bandeja de revisión de casos.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lucero } from "@/components/lucero";
import type { CasoEnRevision } from "@/lib/casos";

export function RevisionCasos({ casos: iniciales }: { casos: CasoEnRevision[] }) {
  const [casos, setCasos] = useState(iniciales);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const router = useRouter();

  async function revisar(c: CasoEnRevision, decision: "publicar" | "rechazar") {
    let motivo: string | undefined;
    if (decision === "rechazar") motivo = prompt("Motivo del rechazo (opcional)") ?? undefined;
    if (decision === "publicar" && c.datos_personales_detectados &&
        !confirm("Lucero detectó datos personales en el relato. ¿Confirmas que el caso no tiene nombres, documentos ni radicados?")) return;
    const res = await fetch(`/api/casos/${c.id}/revision`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ decision, motivo, confirma_sin_datos_personales: c.datos_personales_detectados }),
    });
    const data = await res.json();
    if (!res.ok) return setMensaje(data.error);
    setCasos(casos.filter((x) => x.id !== c.id));
    router.refresh(); // actualiza el contador de casos pendientes del encabezado
    setMensaje(decision === "publicar" ? (c.autor ? `Caso #${c.id} publicado · +${data.luces_otorgadas} Puntos de Confianza para ${c.autor}` : `Caso #${c.id} publicado`) : `Caso #${c.id} rechazado`);
  }

  return (
    <div className="space-y-8">
      {mensaje && <p className="rounded-2xl bg-lucero-claro px-4 py-3 text-sm" role="status">{mensaje}</p>}
      {casos.length === 0 && (
        <div className="flex items-center gap-4">
          <Lucero expresion="celebrando" tamano={72} />
          <p className="text-tinta-suave">No hay casos pendientes.</p>
        </div>
      )}
      {casos.map((c) => (
        <article key={c.id} className="space-y-2 border-t-[3px] border-tinta pt-3.5">
          <p className="text-xs font-bold tracking-wider text-tinta-suave uppercase">
            #{c.id} · {c.origen === "encuesta_ciudadana" ? `Encuesta ciudadana${c.entidad ? ` · ${c.entidad}` : ""}` : c.autor ?? "equipo"} · {c.canal} · {c.eje} {c.poblacion && `· ${c.poblacion}`}
          </p>
          {c.datos_personales_detectados && (
            <p className="inline-flex rounded-full bg-ladrillo-claro px-3 py-1 text-sm font-bold text-ladrillo-oscuro">El relato original tenía datos personales: revisa antes de publicar</p>
          )}
          <h2 className="font-display text-xl font-semibold">{c.titulo}</h2>
          <p className="leading-relaxed">{c.situacion}</p>
          <ol className="list-[upper-alpha] space-y-2 pl-6 text-sm">
            {c.opciones.map((o) => (
              <li key={o.id}>
                {o.texto}{" "}
                {o.es_mejor && <span className="ml-1 rounded-full bg-cerro-claro px-2 py-0.5 text-xs font-bold text-cerro-oscuro">Mejor respuesta</span>}
                <p className="text-tinta-suave">{o.explicacion}</p>
              </li>
            ))}
          </ol>
          <p className="text-xs text-tinta-suave">{c.referencia_manual} · {c.habilidades.join(", ")}</p>
          <div className="flex gap-2 pt-1">
            <button onClick={() => revisar(c, "publicar")} className="rounded-full bg-ladrillo px-5 py-2 font-display text-[15px] font-semibold text-white hover:bg-ladrillo-oscuro">Publicar</button>
            <button onClick={() => revisar(c, "rechazar")} className="rounded-full bg-arena px-5 py-2 font-display text-[15px] font-semibold text-tinta hover:bg-linea">Rechazar</button>
          </div>
        </article>
      ))}
    </div>
  );
}
