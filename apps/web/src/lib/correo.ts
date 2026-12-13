import "server-only";

import type { InformeContenido } from "@/lib/informes";

// Correo institucional vía Microsoft Graph (application permission Mail.Send).
// Variables: AZURE_AD_TENANT_ID, AZURE_AD_CLIENT_ID, AZURE_AD_CLIENT_SECRET y GRAPH_MAIL_SENDER
// (buzón que envía, ej. cuidadores@secretariageneral.gov.co). Sin ellas, los envíos quedan "en cola".

export const correoHabilitado = () =>
  Boolean(process.env.GRAPH_MAIL_SENDER && process.env.AZURE_AD_TENANT_ID && process.env.AZURE_AD_CLIENT_ID && process.env.AZURE_AD_CLIENT_SECRET);

async function tokenGraph() {
  const res = await fetch(`https://login.microsoftonline.com/${process.env.AZURE_AD_TENANT_ID}/oauth2/v2.0/token`, {
    method: "POST",
    body: new URLSearchParams({
      client_id: process.env.AZURE_AD_CLIENT_ID!,
      client_secret: process.env.AZURE_AD_CLIENT_SECRET!,
      scope: "https://graph.microsoft.com/.default",
      grant_type: "client_credentials",
    }),
  });
  if (!res.ok) throw new Error(`No se pudo obtener token de Graph (${res.status})`);
  return ((await res.json()) as { access_token: string }).access_token;
}

export async function enviarCorreo(para: string[], asunto: string, html: string) {
  const token = await tokenGraph();
  const res = await fetch(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(process.env.GRAPH_MAIL_SENDER!)}/sendMail`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      message: {
        subject: asunto,
        body: { contentType: "HTML", content: html },
        toRecipients: para.map((address) => ({ emailAddress: { address } })),
      },
      saveToSentItems: true,
    }),
  });
  if (!res.ok) throw new Error(`Graph sendMail respondió ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Versión HTML del informe para correo (estilos en línea: los clientes de correo ignoran CSS externo). */
export function informeHtml(entidad: string, anio: number, c: InformeContenido, simulado: boolean) {
  const bloque = (titulo: string, items: string) =>
    `<h2 style="font-size:16px;margin:28px 0 10px;color:#1E2235">${titulo}</h2>${items}`;
  return `<!doctype html><html lang="es"><body style="margin:0;background:#FAF6EE;font-family:Arial,Helvetica,sans-serif;color:#1E2235">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fff;border-radius:16px;overflow:hidden">
<tr><td style="background:#FFC233;padding:28px 32px;border-bottom:6px solid #C4472D">
  <p style="margin:0;font-size:11px;letter-spacing:2px;text-transform:uppercase;font-weight:bold">Secretaría General · Cuidadores de la Confianza</p>
  <h1 style="margin:8px 0 0;font-size:24px;line-height:1.25">${esc(c.titular)}</h1>
  <p style="margin:8px 0 0;font-size:13px">${esc(entidad)} · ${anio}</p>
</td></tr>
<tr><td style="padding:28px 32px;font-size:15px;line-height:1.55">
  ${simulado ? `<p style="margin:0 0 16px;padding:8px 12px;border:1px dashed #55586B;border-radius:8px;font-size:12px;color:#55586B">Informe de demostración con datos simulados.</p>` : ""}
  <p style="margin:0">${esc(c.saludo)}</p>
  <table role="presentation" width="100%" style="margin:22px 0;background:#1E2235;border-radius:14px"><tr><td style="padding:20px 24px;color:#fff">
    <p style="margin:0;font-size:40px;font-weight:900;color:#FFC233">${esc(c.dato_destacado.cifra)}</p>
    <p style="margin:4px 0 0;font-size:14px">${esc(c.dato_destacado.texto)}</p>
  </td></tr></table>
  ${bloque("Lo que lograron", c.logros.map((l) => `<p style="margin:0 0 12px"><span style="color:#0AAC23;font-weight:bold">✓</span> <b>${esc(l.titulo)}.</b> ${esc(l.detalle)}</p>`).join(""))}
  ${bloque("Dónde pueden ganar más", c.oportunidades.map((o) => `<p style="margin:0 0 4px"><b>${esc(o.titulo)}.</b> ${esc(o.detalle)}</p><p style="margin:0 0 14px;color:#C4472D;font-size:14px">→ ${esc(o.accion)}</p>`).join(""))}
  <table role="presentation" width="100%" style="margin:24px 0;background:#FFF0C7;border-left:5px solid #FFC233;border-radius:8px"><tr><td style="padding:14px 18px">
    <p style="margin:0;font-size:12px;font-weight:bold;text-transform:uppercase;letter-spacing:1px">Próximo paso</p>
    <p style="margin:4px 0 0">${esc(c.proximo_paso)}</p>
  </td></tr></table>
  <p style="margin:0">${esc(c.cierre)}</p>
  <p style="margin:24px 0 0;font-size:13px;color:#55586B">Equipo de Cuidadores de la Confianza<br>Secretaría General · Alcaldía Mayor de Bogotá</p>
</td></tr></table></td></tr></table></body></html>`;
}
