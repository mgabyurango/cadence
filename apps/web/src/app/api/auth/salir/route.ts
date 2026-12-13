import { cerrarSesion } from "@/lib/auth";

// POST desde el botón "Salir" (formulario, para no depender de JavaScript).
export async function POST(request: Request) {
  await cerrarSesion();
  return Response.redirect(new URL("/login", request.url), 303);
}
