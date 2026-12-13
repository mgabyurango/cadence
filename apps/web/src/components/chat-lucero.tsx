"use client";

// Chat con Lucero: el servidor cuenta un caso y Lucero lo convierte en caso de práctica.
import { useLayoutEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { MensajeLucero, TurnoLucero } from "@/lib/lucero";
import { Lucero, type ExpresionLucero } from "@/components/lucero";

const SALUDO = "¡Hola! Soy Lucero. Cuéntame un caso que hayas vivido atendiendo a alguien: difícil, bonito o en el que no supiste qué hacer.";

export function ChatLucero() {
  const [mensajes, setMensajes] = useState<MensajeLucero[]>([]);
  const [texto, setTexto] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [final, setFinal] = useState<TurnoLucero | null>(null);
  const router = useRouter();

  function nuevoChat() {
    setMensajes([]);
    setTexto("");
    setError(null);
    setFinal(null);
  }

  // Next.js conserva el estado de la página al navegar (Activity). Si la conversación ya terminó,
  // al salir de la página se limpia para que la próxima vez empiece un chat nuevo.
  // Una conversación a medias sí se conserva, para no perder lo que estaba escribiendo.
  const terminado = final !== null;
  useLayoutEffect(() => {
    if (!terminado) return;
    return () => {
      setMensajes([]);
      setFinal(null);
    };
  }, [terminado]);

  async function enviar() {
    const t = texto.trim();
    if (!t || cargando) return;
    const nuevos: MensajeLucero[] = [...mensajes, { rol: "servidor", texto: t }];
    setMensajes(nuevos);
    setTexto("");
    setCargando(true);
    setError(null);
    try {
      const res = await fetch("/api/lucero/caso", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mensajes: nuevos }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error");
      const turno = data as TurnoLucero;
      setMensajes([...nuevos, { rol: "lucero", texto: turno.respuesta_a_servidor }]);
      if (turno.listo) {
        setFinal(turno);
        router.refresh(); // actualiza "Mis casos"
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
      setMensajes(mensajes); // devuelve el texto para reintentar
      setTexto(t);
    } finally {
      setCargando(false);
    }
  }

  return (
    <div className="space-y-3">
      <DiceLucero expresion="feliz">{SALUDO}</DiceLucero>
      {mensajes.map((m, i) =>
        m.rol === "lucero" ? (
          <DiceLucero key={i} expresion={final && i === mensajes.length - 1 ? "celebrando" : "motivada"}>{m.texto}</DiceLucero>
        ) : (
          <p key={i} className="ml-12 rounded bg-amber-100 p-3">{m.texto}</p>
        ),
      )}
      {cargando && <DiceLucero expresion="pensativa" tenue>Lucero está pensando…</DiceLucero>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      {final?.caso ? (
        <div className="rounded border p-3">
          <p className="text-sm text-zinc-500">Caso #{final.caso_id} enviado a revisión</p>
          <p className="font-semibold">{final.caso.titulo}</p>
          <p className="mt-1">{final.caso.situacion}</p>
          <ol className="mt-2 list-[upper-alpha] space-y-1 pl-6">
            {final.caso.opciones.map((o, i) => (
              <li key={i}>
                {o.texto} {o.es_mejor && "✅"}
              </li>
            ))}
          </ol>
          <p className="mt-2 text-sm text-zinc-500">Si lo publican, ganas 100 Puntos de Confianza</p>
          <button onClick={nuevoChat} className="mt-3 rounded border px-3 py-1">
            Contar otro caso
          </button>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            enviar();
          }}
          className="flex gap-2"
        >
          <textarea
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            rows={3}
            maxLength={4000}
            placeholder="Escribe aquí…"
            className="flex-1 rounded border p-2"
          />
          <button disabled={cargando || !texto.trim()} className="rounded border px-4 disabled:opacity-50">
            Enviar
          </button>
        </form>
      )}
    </div>
  );
}

function DiceLucero({ expresion, tenue = false, children }: { expresion: ExpresionLucero; tenue?: boolean; children: React.ReactNode }) {
  return (
    <div className="flex items-end gap-2">
      <Lucero expresion={expresion} tamano={44} className="shrink-0" />
      <p className={`rounded bg-white p-3 ${tenue ? "text-sm text-zinc-500" : ""}`}>{children}</p>
    </div>
  );
}
