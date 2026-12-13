// Boletín para todas las entidades (tarea 3.5): tipos, limpieza de lo que devuelve la IA y versiones de texto.
// Puro (sin base de datos): lo usan el servidor, la pantalla y las pruebas.
import { diaHora, numero } from "./formato";

export type Reconocimiento = { ref: string; motivo: string };
export type TipoReconocimiento = "entidades" | "personas" | "compis";
export const TIPOS: TipoReconocimiento[] = ["entidades", "personas", "compis"];

export type BoletinContenido = {
  asunto: string;
  titulo: string;
  introduccion: string;
  invitacion: string;
  reconocimientos_entidades: Reconocimiento[];
  reconocimientos_personas: Reconocimiento[];
  reconocimientos_compis: Reconocimiento[];
  tip_lucero: string;
  cierre: string;
};

export type SesionBoletin = {
  id: number;
  curso: string;
  ciclo: number | null;
  modalidad: string;
  inicio: string;
  duracion_min: number | null;
  anfitriona: string | null;
  cupo: number | null;
  inscritos: number;
  inscripcion_url: string | null;
};

/** Candidato a reconocimiento. `nombre` lo pone la plataforma (no la IA) delante del motivo. */
export type Candidato = { ref: string; nombre: string; [dato: string]: unknown };

export type HechosBoletin = {
  semana_iso: string;
  periodo: { desde: string; hasta: string };
  totales: Record<string, number>;
  proximas_sesiones: SesionBoletin[];
  entidades_candidatas: Candidato[];
  personas_candidatas: Candidato[];
  compis_candidatos: Candidato[];
  datos_simulados: boolean;
};

const CANDIDATOS: Record<TipoReconocimiento, keyof HechosBoletin> = {
  entidades: "entidades_candidatas",
  personas: "personas_candidatas",
  compis: "compis_candidatos",
};
export const MAX_POR_TIPO = 3;

export const MODALIDAD: Record<string, string> = {
  presencial: "Presencial",
  virtual_sincronica: "Virtual en vivo (Teams)",
  virtual_asincronica: "Virtual a tu ritmo (Moodle)",
};

export function candidatosDe(h: HechosBoletin, tipo: TipoReconocimiento): Candidato[] {
  return h[CANDIDATOS[tipo]] as Candidato[];
}

export function reconocimientosDe(c: BoletinContenido, tipo: TipoReconocimiento): Reconocimiento[] {
  return c[`reconocimientos_${tipo}`];
}

/**
 * Revisa lo que devolvió la IA: textos completos y reconocimientos solo de candidatos reales
 * (por `ref`), sin repetir y máximo 3 por tipo. Devuelve el contenido limpio o qué falta.
 */
export function limpiarContenido(c: unknown, h: HechosBoletin): { contenido: BoletinContenido; descartados: number } | { error: string } {
  if (!c || typeof c !== "object") return { error: "sin contenido" };
  const x = c as Record<string, unknown>;
  for (const k of ["asunto", "titulo", "introduccion", "invitacion", "tip_lucero", "cierre"]) {
    if (typeof x[k] !== "string" || !(x[k] as string).trim()) return { error: k };
  }
  let descartados = 0;
  const limpio = { ...(x as BoletinContenido) };
  for (const tipo of TIPOS) {
    const validos = new Set(candidatosDe(h, tipo).map((k) => k.ref));
    const vistos = new Set<string>();
    const lista = Array.isArray(x[`reconocimientos_${tipo}`]) ? (x[`reconocimientos_${tipo}`] as Reconocimiento[]) : [];
    const buenos = lista.filter((r) => {
      const ok = r && typeof r.ref === "string" && validos.has(r.ref) && !vistos.has(r.ref) && typeof r.motivo === "string" && r.motivo.trim() !== "";
      if (ok) vistos.add(r.ref);
      return ok;
    });
    descartados += lista.length - Math.min(buenos.length, MAX_POR_TIPO);
    limpio[`reconocimientos_${tipo}`] = buenos.slice(0, MAX_POR_TIPO).map((r) => ({ ref: r.ref, motivo: r.motivo.trim() }));
  }
  return { contenido: limpio, descartados };
}

/** Quita un reconocimiento (la Secretaría lo hace antes de enviar, por ejemplo si alguien no quiere aparecer). */
export function quitarReconocimiento(c: BoletinContenido, tipo: TipoReconocimiento, ref: string): BoletinContenido {
  return { ...c, [`reconocimientos_${tipo}`]: reconocimientosDe(c, tipo).filter((r) => r.ref !== ref) };
}

/** Nombre que pone la plataforma delante del motivo. */
export function nombreDe(h: HechosBoletin, tipo: TipoReconocimiento, ref: string) {
  return candidatosDe(h, tipo).find((k) => k.ref === ref)?.nombre ?? "";
}

export function lineaSesion(s: SesionBoletin) {
  const lugar = s.modalidad === "presencial" && s.anfitriona ? ` en ${s.anfitriona}` : "";
  const cupos = s.cupo ? ` · ${numero(Math.max(0, s.cupo - s.inscritos))} cupos libres` : "";
  return `${diaHora(s.inicio)} · ${MODALIDAD[s.modalidad] ?? s.modalidad}${lugar}${cupos}`;
}

const TITULOS: Record<TipoReconocimiento, string> = {
  entidades: "Entidades que brillaron",
  personas: "Quienes compartieron sus casos con Lucero",
  compis: "Compis del cuidado",
};
export const titularReconocimiento = (t: TipoReconocimiento) => TITULOS[t];

/** Versión para el canal de WhatsApp (texto plano con formato de WhatsApp). */
export function boletinWhatsapp(c: BoletinContenido, h: HechosBoletin) {
  const partes = [`*${c.titulo}*`, c.introduccion];
  if (h.proximas_sesiones.length) {
    partes.push(
      `📅 *Próximas sesiones*\n${c.invitacion}\n` +
        h.proximas_sesiones
          .map((s) => `• *${s.curso}*: ${lineaSesion(s)}${s.inscripcion_url ? `\n  Inscríbete: ${s.inscripcion_url}` : ""}`)
          .join("\n"),
    );
  }
  for (const tipo of TIPOS) {
    const rs = reconocimientosDe(c, tipo);
    if (rs.length) partes.push(`👏 *${TITULOS[tipo]}*\n` + rs.map((r) => `• *${nombreDe(h, tipo, r.ref)}*: ${r.motivo}`).join("\n"));
  }
  partes.push(`💛 *El tip de Lucero:* ${c.tip_lucero}`, c.cierre);
  return partes.join("\n\n");
}

const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);

/** Versión HTML para correo (estilos en línea). `appUrl` sirve para la imagen de Lucero. */
export function boletinHtml(c: BoletinContenido, h: HechosBoletin, appUrl: string) {
  const sesiones = h.proximas_sesiones
    .map(
      (s) => `<tr><td style="padding:12px 0;border-bottom:1px solid #E6E6E6">
  <p style="margin:0;font-weight:bold">${esc(s.curso)}</p>
  <p style="margin:2px 0 0;font-size:13px;color:#5F5F5F">${esc(lineaSesion(s))}</p>
</td><td align="right" style="padding:12px 0 12px 12px;border-bottom:1px solid #E6E6E6">${
        s.inscripcion_url
          ? `<a href="${esc(s.inscripcion_url)}" style="display:inline-block;background:#C8102E;color:#fff;text-decoration:none;font-weight:bold;font-size:13px;padding:8px 14px;border-radius:999px">Inscribirme</a>`
          : ""
      }</td></tr>`,
    )
    .join("");
  const reconocimientos = TIPOS.map((tipo) => {
    const rs = reconocimientosDe(c, tipo);
    if (!rs.length) return "";
    return `<h2 style="font-size:16px;margin:28px 0 10px">${TITULOS[tipo]}</h2>${rs
      .map((r) => `<p style="margin:0 0 12px">👏 <b>${esc(nombreDe(h, tipo, r.ref))}:</b> ${esc(r.motivo)}</p>`)
      .join("")}`;
  }).join("");
  return `<!doctype html><html lang="es"><body style="margin:0;background:#F5F5F2;font-family:Arial,Helvetica,sans-serif;color:#1D1D1B">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fff;border-radius:16px;overflow:hidden">
<tr><td style="background:#FFCD00;padding:24px 32px;border-bottom:6px solid #C8102E">
  <table role="presentation" width="100%"><tr>
    <td width="88" valign="middle"><img src="${esc(appUrl)}/lucero/emocionada.png" width="80" height="80" alt="Lucero" style="display:block"></td>
    <td valign="middle">
      <p style="margin:0;font-size:11px;letter-spacing:2px;text-transform:uppercase;font-weight:bold">Boletín · Cuidadores de la Confianza</p>
      <h1 style="margin:6px 0 0;font-size:24px;line-height:1.25">${esc(c.titulo)}</h1>
    </td>
  </tr></table>
</td></tr>
<tr><td style="padding:28px 32px;font-size:15px;line-height:1.55">
  ${h.datos_simulados ? `<p style="margin:0 0 16px;padding:8px 12px;border:1px dashed #5F5F5F;border-radius:8px;font-size:12px;color:#5F5F5F">Boletín de demostración con datos simulados.</p>` : ""}
  <p style="margin:0">${esc(c.introduccion)}</p>
  ${
    h.proximas_sesiones.length
      ? `<h2 style="font-size:16px;margin:28px 0 6px">Próximas sesiones</h2><p style="margin:0 0 4px">${esc(c.invitacion)}</p>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${sesiones}</table>`
      : ""
  }
  ${reconocimientos}
  <table role="presentation" width="100%" style="margin:24px 0;background:#FFF6CC;border-left:5px solid #FFCD00;border-radius:8px"><tr><td style="padding:14px 18px">
    <p style="margin:0;font-size:12px;font-weight:bold;text-transform:uppercase;letter-spacing:1px">El tip de Lucero</p>
    <p style="margin:4px 0 0">${esc(c.tip_lucero)}</p>
  </td></tr></table>
  <p style="margin:0">${esc(c.cierre)}</p>
  <p style="margin:24px 0 0;font-size:13px;color:#5F5F5F">Lucero y el equipo de Cuidadores de la Confianza<br>Secretaría General · Alcaldía Mayor de Bogotá</p>
</td></tr></table></td></tr></table></body></html>`;
}
