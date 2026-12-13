"use client";

import { useActionState } from "react";
import { entrarConClave } from "./actions";

export function FormularioLogin() {
  const [estado, accion, enviando] = useActionState(entrarConClave, { error: null });
  return (
    <form action={accion} className="space-y-3">
      <label className="block">
        <span className="text-sm">Usuario</span>
        <input name="usuario" autoComplete="username" required className="mt-1 block w-full rounded border p-2" />
      </label>
      <label className="block">
        <span className="text-sm">Contraseña</span>
        <input name="clave" type="password" autoComplete="current-password" required className="mt-1 block w-full rounded border p-2" />
      </label>
      {estado.error && <p className="text-sm text-red-600">{estado.error}</p>}
      <button disabled={enviando} className="w-full rounded border bg-white p-2 disabled:opacity-50">
        {enviando ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
