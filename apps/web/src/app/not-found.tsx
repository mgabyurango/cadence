import Link from "next/link";
import { Lucero } from "@/components/lucero";

export default function NoEncontrada() {
  return (
    <main className="mx-auto flex max-w-md flex-col items-center p-10 text-center">
      <Lucero expresion="confundida" tamano={140} prioridad />
      <h1 className="mt-4 text-2xl font-semibold">Esta página no existe</h1>
      <p className="mt-2 text-[#55586B]">Lucero la buscó por todo Bogotá y no la encontró.</p>
      <Link href="/" className="mt-6 rounded-full bg-[#C4472D] px-5 py-2 font-semibold text-white hover:bg-[#9C3520]">Volver al inicio</Link>
    </main>
  );
}
