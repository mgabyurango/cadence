import { cookies } from "next/headers";
import { iniciarSesion, rolDe } from "@/lib/auth";
import { rows } from "@/lib/db";
import { COOKIE_MS, microsoftHabilitado, perfilMicrosoft } from "@/lib/microsoft";

const volver = (request: Request, ruta: string) => Response.redirect(new URL(ruta, request.url), 303);

export async function GET(request: Request) {
  if (!microsoftHabilitado()) return volver(request, "/login");
  const url = new URL(request.url);
  const jar = await cookies();
  const [state, verifier] = (jar.get(COOKIE_MS)?.value ?? "").split(".");
  jar.delete(COOKIE_MS);

  const code = url.searchParams.get("code");
  if (!code || !state || url.searchParams.get("state") !== state) return volver(request, "/login?error=microsoft");

  const perfil = await perfilMicrosoft(code, verifier);
  if (!perfil) return volver(request, "/login?error=microsoft");

  // Solo personas creadas por el equipo: por entra_oid, o por correo la primera vez.
  const [p] = await rows<{ id: string }>(
    `SELECT id FROM core.persona
     WHERE anonimizado_en IS NULL AND (entra_oid = $1 OR ($2::text IS NOT NULL AND lower(correo) = $2))
     ORDER BY (entra_oid = $1) DESC NULLS LAST LIMIT 1`,
    [perfil.oid, perfil.correo],
  );
  const rol = p ? await rolDe(p.id) : null;
  if (!p || !rol) return volver(request, "/login?error=sin_cuenta");

  await rows(`UPDATE core.persona SET entra_oid = $2 WHERE id = $1 AND entra_oid IS NULL`, [p.id, perfil.oid]);
  await iniciarSesion(p.id, rol, "microsoft");
  return volver(request, "/");
}
