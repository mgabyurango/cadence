import { redirect } from "next/navigation";
import { usuarioActual } from "@/lib/auth";
import { microsoftHabilitado } from "@/lib/microsoft";
import { FormularioLogin } from "./formulario";
import { Lucero } from "@/components/lucero";

export const instant = false;

const ERRORES: Record<string, string> = {
  sin_cuenta: "Tu cuenta de Microsoft no está registrada en Confía. Pídele acceso a tu enlace de entidad.",
  microsoft: "No pudimos completar el ingreso con Microsoft. Intenta de nuevo.",
};

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await usuarioActual()) redirect("/");
  const { error } = await searchParams;
  return (
    <main className="mx-auto max-w-sm p-8">
      <Lucero expresion="feliz" tamano={96} prioridad />
      <h1 className="mt-2 text-2xl font-semibold">Entrar a Confía</h1>
      <div className="mt-6">
        <FormularioLogin />
      </div>
      {error && ERRORES[error] && <p className="mt-3 text-sm text-red-600">{ERRORES[error]}</p>}
      {microsoftHabilitado() && (
        <a href="/api/auth/microsoft" className="mt-4 block w-full rounded border bg-white p-2 text-center">
          Entrar con Microsoft
        </a>
      )}
    </main>
  );
}
