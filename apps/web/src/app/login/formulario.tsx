"use client";

import { useActionState } from "react";
import { entrarConClave } from "./actions";

export function FormularioLogin() {
  const [estado, accion, enviando] = useActionState(entrarConClave, { error: null });
  const campo = "mt-1 block w-full rounded-lg border border-linea bg-papel px-3 py-2.5 focus:border-tinta focus:outline-none";
  return (
    <form action={accion} className="space-y-4">
      <label className="block">
        <span className="text-sm font-bold">Usuario</span>
        <input name="usuario" autoComplete="username" required className={campo} />
      </label>
      <label className="block">
        <span className="text-sm font-bold">Contraseña</span>
        <input name="clave" type="password" autoComplete="current-password" required className={campo} />
      </label>
      {estado.error && <p className="text-sm font-bold text-ladrillo">{estado.error}</p>}
      <button
        disabled={enviando}
        className="w-full rounded-full bg-ladrillo px-5 py-3 font-display text-[15px] font-semibold text-white hover:bg-ladrillo-oscuro disabled:opacity-50"
      >
        {enviando ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
