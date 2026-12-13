"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requerirUsuario } from "@/lib/auth";
import { ajustarRacha, buscarCompi, confirmarActividad, proponerActividad, TIPOS_COMPI, type TipoCompi } from "@/lib/comunidad";
import { ROLES } from "@/lib/roles";

const PERFIL = "/servidor/perfil";

export async function guardarMeta(form: FormData) {
  const u = await requerirUsuario(ROLES.funcionario);
  await ajustarRacha(u.id, { meta: Number(form.get("meta")) || 3 });
  revalidatePath(PERFIL);
  redirect(`${PERFIL}#racha`);
}

export async function cambiarPausa(form: FormData) {
  const u = await requerirUsuario(ROLES.funcionario);
  await ajustarRacha(u.id, { pausar: form.get("pausar") === "si" });
  revalidatePath(PERFIL);
  redirect(`${PERFIL}#racha`);
}

export async function pedirCompi() {
  const u = await requerirUsuario(ROLES.funcionario);
  const ok = await buscarCompi(u.id);
  revalidatePath(PERFIL);
  redirect(ok ? `${PERFIL}#compi` : `${PERFIL}?compi=nadie#compi`);
}

export async function registrarActividadCompi(form: FormData) {
  const u = await requerirUsuario(ROLES.funcionario);
  const tipo = String(form.get("tipo")) as TipoCompi;
  if (!(tipo in TIPOS_COMPI)) return;
  await proponerActividad(u.id, tipo, String(form.get("nota") ?? ""));
  revalidatePath(PERFIL);
  redirect(`${PERFIL}#compi`);
}

export async function confirmarActividadCompi(form: FormData) {
  const u = await requerirUsuario(ROLES.funcionario);
  const puntos = await confirmarActividad(u.id, String(form.get("actividad")));
  revalidatePath(PERFIL);
  redirect(puntos ? `${PERFIL}?compi=puntos#compi` : `${PERFIL}#compi`);
}
