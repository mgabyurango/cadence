"use client";

// Chat funcional con Lucero. Sin diseño final: el branding llega después.
import { useLayoutEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { MensajeLucero, TurnoLucero } from "@/lib/lucero";

const SALUDO = "¡Hola! Soy Lucero ⭐ Cuéntame un caso que hayas vivido atendiendo a alguien: difícil, bonito o en el que no supiste qué hacer.";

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
      <p className="rounded bg-white p-3">⭐ {SALUDO}</p>
      {mensajes.map((m, i) => (
        <p key={i} className={m.rol === "servidor" ? "ml-12 rounded bg-amber-100 p-3" : "rounded bg-white p-3"}>
          {m.rol === "lucero" && "⭐ "}
          {m.texto}
        </p>
      ))}
      {cargando && <p className="text-sm text-zinc-500">Lucero está pensando…</p>}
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
          <p className="mt-2 text-sm text-zinc-500">Si lo publican, ganas 150 Luces ⭐</p>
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
