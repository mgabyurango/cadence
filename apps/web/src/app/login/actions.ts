"use server";

import { redirect } from "next/navigation";
import { iniciarSesion, verificarCredenciales } from "@/lib/auth";

export type EstadoLogin = { error: string | null };

export async function entrarConClave(_: EstadoLogin, form: FormData): Promise<EstadoLogin> {
  const usuario = String(form.get("usuario") ?? "");
  const clave = String(form.get("clave") ?? "");
  if (!usuario || !clave) return { error: "Escribe tu usuario y tu contraseña." };
  const ok = await verificarCredenciales(usuario, clave);
  if (!ok) return { error: "Usuario o contraseña incorrectos." };
  await iniciarSesion(ok.personaId, ok.rol, "clave");
  redirect("/");
}
