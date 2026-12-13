/* eslint-disable @next/next/no-img-element -- símbolo de marca en SVG */
import { redirect } from "next/navigation";
import { usuarioActual } from "@/lib/auth";
import { microsoftHabilitado } from "@/lib/microsoft";
import { FormularioLogin } from "./formulario";

export const instant = false;

const ERRORES: Record<string, string> = {
  sin_cuenta: "Tu cuenta de Microsoft no está registrada en Confía. Pídele acceso a tu enlace de entidad.",
  microsoft: "No pudimos completar el ingreso con Microsoft. Intenta de nuevo.",
};

/** Logo de Microsoft (cuatro cuadros): es la marca del proveedor de ingreso, no un ícono decorativo. */
function LogoMicrosoft() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
      <rect width="10" height="10" fill="#F25022" />
      <rect x="12" width="10" height="10" fill="#7FBA00" />
      <rect y="12" width="10" height="10" fill="#00A4EF" />
      <rect x="12" y="12" width="10" height="10" fill="#FFB900" />
    </svg>
  );
}

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await usuarioActual()) redirect("/");
  const { error } = await searchParams;
  const conMicrosoft = microsoftHabilitado();
  return (
    <main className="flex min-h-[calc(100vh-1px)] items-center justify-center px-5 py-10">
      <div className="w-full max-w-xl space-y-6 rounded-3xl bg-white px-7 py-10 sm:px-12 sm:py-12">
        <img src="/marca/simbolo.svg" alt="Cuidadores de la Confianza" width={72} height={72} />
        <h1 className="text-4xl leading-tight font-semibold sm:text-5xl">Entra a Cuidadores de la Confianza</h1>
        <p className="text-[17px] leading-relaxed text-tinta-suave">
          Inicia sesión con tu cuenta institucional. La plataforma ya sabe en qué entidad trabajas y qué te toca.
        </p>

        {conMicrosoft ? (
          <a
            href="/api/auth/microsoft"
            className="flex w-full items-center justify-center gap-3 rounded-full border-2 border-tinta px-5 py-3.5 font-display text-[17px] font-semibold hover:bg-arena"
          >
            <LogoMicrosoft />
            Continuar con tu cuenta institucional (Microsoft)
          </a>
        ) : (
          <p className="flex w-full items-center justify-center gap-3 rounded-full border-2 border-dashed border-linea px-5 py-3.5 text-center text-tinta-suave">
            <LogoMicrosoft />
            El ingreso con Microsoft se activa cuando la entidad lo conecte
          </p>
        )}
        {error && ERRORES[error] && <p className="text-sm font-bold text-ladrillo">{ERRORES[error]}</p>}

        <details open={!conMicrosoft} className="group border-t border-linea pt-5">
          <summary className="cursor-pointer font-bold text-ladrillo hover:underline">Entrar con usuario y contraseña</summary>
          <div className="mt-4">
            <FormularioLogin />
          </div>
        </details>

        <p className="text-[15px] leading-relaxed text-tinta-suave">
          Después de entrar verás tu ruta de formación y tu práctica del día. Si no tienes cuenta, pídesela a tu enlace de entidad.
        </p>
      </div>
    </main>
  );
}
