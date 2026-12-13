import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Confía · Cuidadores de la Confianza",
  description: "Entrenamiento diario para quienes atienden a la ciudadanía en Bogotá",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-amber-50/40 text-zinc-900 antialiased">{children}</body>
    </html>
  );
}
