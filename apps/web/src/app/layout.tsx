import type { Metadata } from "next";
import { Suspense } from "react";
import { Ancizar_Sans, Bricolage_Grotesque } from "next/font/google";
import { Encabezado } from "@/components/encabezado";
import "./globals.css";

// Letras de la marca (se descargan al compilar y se sirven desde la app): títulos y cifras / texto
const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap" });
const texto = Ancizar_Sans({ subsets: ["latin"], variable: "--font-ancizar", display: "swap" });

export const metadata: Metadata = {
  title: "Confía · Cuidadores de la Confianza",
  description: "Entrenamiento diario para quienes atienden a la ciudadanía en Bogotá",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={`${display.variable} ${texto.variable}`}>
      <body className="min-h-screen bg-papel text-tinta antialiased">
        {/* Lee la sesión: va dentro de Suspense para no bloquear el resto de la página */}
        <Suspense fallback={null}>
          <Encabezado />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
