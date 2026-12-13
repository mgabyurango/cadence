import { NextResponse, type NextRequest } from "next/server";

// Filtro rápido: sin cookie de sesión no se entra. La validación real (sesión vigente y rol)
// la hace cada página y cada API con requerirUsuario / usuarioApi.
const COOKIE = "confia_sesion";

export function proxy(request: NextRequest) {
  if (request.cookies.has(COOKIE)) return NextResponse.next();
  if (request.nextUrl.pathname.startsWith("/api/")) {
    return Response.json({ error: "Inicia sesión" }, { status: 401 });
  }
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  // Públicas: login, ingreso con Microsoft, QR ciudadano (/c/...), archivos estáticos,
  // las imágenes de Lucero (/lucero/...), los símbolos de marca y el manual de piezas (/marca...) y los íconos de la app.
  matcher: ["/((?!login|api/auth|c/|lucero/|marca|_next/static|_next/image|favicon.ico|icon.png|apple-icon.png).*)"],
};
