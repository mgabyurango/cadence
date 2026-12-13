import "server-only";

/**
 * Ingreso con Microsoft (Entra ID), flujo de código de autorización con PKCE.
 * Se activa solo si están las variables de entorno. Solo entran personas que el equipo ya creó
 * (se busca por entra_oid o por correo): Microsoft no crea usuarios nuevos en Confía.
 *
 * Registro de la app en Entra ID: tipo "Web", redirect URI = {APP_URL}/api/auth/microsoft/callback,
 * permiso delegado de Microsoft Graph `User.Read`.
 */
export const MS = {
  tenant: process.env.AZURE_AD_TENANT_ID,
  clientId: process.env.AZURE_AD_CLIENT_ID,
  clientSecret: process.env.AZURE_AD_CLIENT_SECRET,
  appUrl: process.env.APP_URL ?? "http://localhost:3000",
};

/** Cookie temporal con state + verificador PKCE. */
export const COOKIE_MS = "confia_ms";

export const microsoftHabilitado = () => Boolean(MS.tenant && MS.clientId && MS.clientSecret);

export const redirectUri = () => `${MS.appUrl}/api/auth/microsoft/callback`;

export const authorizeUrl = (state: string, challenge: string) => {
  const u = new URL(`https://login.microsoftonline.com/${MS.tenant}/oauth2/v2.0/authorize`);
  u.search = new URLSearchParams({
    client_id: MS.clientId!,
    response_type: "code",
    redirect_uri: redirectUri(),
    response_mode: "query",
    scope: "openid profile email User.Read",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  }).toString();
  return u.toString();
};

/** Cambia el código por un token y consulta /me en Graph. El token viene directo de Microsoft por TLS. */
export async function perfilMicrosoft(code: string, verifier: string): Promise<{ oid: string; correo: string | null } | null> {
  const res = await fetch(`https://login.microsoftonline.com/${MS.tenant}/oauth2/v2.0/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: MS.clientId!,
      client_secret: MS.clientSecret!,
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri(),
      code_verifier: verifier,
    }),
  });
  if (!res.ok) return null;
  const { access_token } = (await res.json()) as { access_token?: string };
  if (!access_token) return null;
  const me = await fetch("https://graph.microsoft.com/v1.0/me?$select=id,mail,userPrincipalName", {
    headers: { authorization: `Bearer ${access_token}` },
  });
  if (!me.ok) return null;
  const p = (await me.json()) as { id: string; mail?: string | null; userPrincipalName?: string };
  return { oid: p.id, correo: (p.mail ?? p.userPrincipalName ?? null)?.toLowerCase() ?? null };
}
