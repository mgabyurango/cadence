import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { authorizeUrl, COOKIE_MS, microsoftHabilitado } from "@/lib/microsoft";

// Inicia el ingreso con Microsoft: guarda state + verificador PKCE en una cookie corta y redirige.
export async function GET() {
  if (!microsoftHabilitado()) return Response.json({ error: "Ingreso con Microsoft no configurado" }, { status: 404 });
  const state = randomBytes(16).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  (await cookies()).set(COOKIE_MS, `${state}.${verifier}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/auth/microsoft",
    maxAge: 600,
  });
  return Response.redirect(authorizeUrl(state, challenge), 302);
}
