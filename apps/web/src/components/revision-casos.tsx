"use client";

// Bandeja de revisión funcional. Sin diseño final.
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { CasoEnRevision } from "@/lib/casos";

export function RevisionCasos({ casos: iniciales }: { casos: CasoEnRevision[] }) {
  const [casos, setCasos] = useState(iniciales);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const router = useRouter();

  async function revisar(c: CasoEnRevision, decision: "publicar" | "rechazar") {
    let motivo: string | undefined;
    if (decision === "rechazar") motivo = prompt("Motivo del rechazo (opcional)") ?? undefined;
    if (decision === "publicar" && c.datos_personales_detectados &&
        !confirm("Se detectaron datos personales en el texto original. ¿Confirmas que el caso no tiene nombres, documentos ni radicados?")) return;
    const res = await fetch(`/api/casos/${c.id}/revision`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ decision, motivo, confirma_sin_datos_personales: c.datos_personales_detectados }),
    });
    const data = await res.json();
    if (!res.ok) return setMensaje(data.error);
    setCasos(casos.filter((x) => x.id !== c.id));
    router.refresh(); // actualiza el contador de casos pendientes del encabezado
    setMensaje(
      decision === "rechazar"
        ? `Caso #${c.id} rechazado`
        : c.autor
          ? `Caso #${c.id} publicado · +${data.luces_otorgadas} Luces para ${c.autor}`
          : `Caso #${c.id} publicado`,
    );
  }

  return (
    <div className="space-y-4">
      {mensaje && <p className="rounded bg-white p-2 text-sm">{mensaje}</p>}
      {casos.length === 0 && <p className="text-zinc-500">No hay casos pendientes.</p>}
      {casos.map((c) => (
        <article key={c.id} className="rounded border bg-white p-4">
          <p className="text-xs text-zinc-500">
            #{c.id} · {origen(c)} · {c.canal} · {c.eje} {c.poblacion && `· ${c.poblacion}`}
          </p>
          {c.datos_personales_detectados && (
            <p className="text-sm text-red-600">
              ⚠ {c.origen === "encuesta_ciudadana" ? "Los comentarios ciudadanos tenían" : "El relato original tenía"} datos personales: revisa antes de publicar
            </p>
          )}
          <h2 className="mt-1 font-semibold">{c.titulo}</h2>
          <p className="mt-1">{c.situacion}</p>
          <ol className="mt-2 list-[upper-alpha] space-y-2 pl-6 text-sm">
            {c.opciones.map((o) => (
              <li key={o.id}>
                {o.texto} {o.es_mejor && "✅"}
                <p className="text-zinc-500">{o.explicacion}</p>
              </li>
            ))}
          </ol>
          <p className="mt-2 text-xs text-zinc-500">{c.referencia_manual} · {c.habilidades.join(", ")}</p>
          <div className="mt-3 flex gap-2">
            <button onClick={() => revisar(c, "publicar")} className="rounded border px-3 py-1">Publicar</button>
            <button onClick={() => revisar(c, "rechazar")} className="rounded border px-3 py-1">Rechazar</button>
          </div>
        </article>
      ))}
    </div>
  );
}

function origen(c: CasoEnRevision) {
  if (c.autor) return c.autor;
  if (c.origen === "encuesta_ciudadana") return `encuesta ciudadana${c.entidad ? ` · ${c.entidad}` : ""}`;
  return "equipo";
}
