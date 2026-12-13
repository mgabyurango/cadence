import Link from "next/link";
import { Lucero } from "@/components/lucero";

export function PorConstruir({ titulo, persona, items }: { titulo: string; persona: string; items: string[] }) {
  return (
    <main className="mx-auto max-w-2xl space-y-6 px-5 py-8 sm:px-8">
      <Link href="/" className="text-sm font-bold text-ladrillo hover:underline">← Inicio</Link>
      <div className="flex items-center gap-4">
        <Lucero expresion="estudiando" tamano={80} />
        <div>
          <h1 className="text-3xl leading-tight font-semibold">{titulo}</h1>
          <p className="mt-1 text-sm text-tinta-suave">Por construir · {persona} · ver TAREAS.md</p>
        </div>
      </div>
      <ul className="space-y-1 border-t-[3px] border-tinta pt-3.5 pl-5 list-disc text-tinta">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
    </main>
  );
}
