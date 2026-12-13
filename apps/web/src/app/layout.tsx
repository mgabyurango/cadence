import type { Metadata } from "next";
import { Suspense } from "react";
import { Encabezado } from "@/components/encabezado";
import "./globals.css";

export const metadata: Metadata = {
  title: "Confía · Cuidadores de la Confianza",
  description: "Entrenamiento diario para quienes atienden a la ciudadanía en Bogotá",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-amber-50/40 text-zinc-900 antialiased">
        {/* Lee la sesión: va dentro de Suspense para no bloquear el resto de la página */}
        <Suspense fallback={null}>
          <Encabezado />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
