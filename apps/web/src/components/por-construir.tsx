import Link from "next/link";
import { Lucero } from "@/components/lucero";

export function PorConstruir({ titulo, persona, items }: { titulo: string; persona: string; items: string[] }) {
  return (
    <main className="mx-auto max-w-2xl p-8">
      <Link href="/" className="text-sm text-amber-700">← Inicio</Link>
      <div className="mt-4 flex items-center gap-4">
        <Lucero expresion="estudiando" tamano={80} />
        <div>
          <h1 className="text-2xl font-semibold">{titulo}</h1>
          <p className="mt-1 text-sm text-zinc-500">Por construir · {persona} · ver TAREAS.md</p>
        </div>
      </div>
      <ul className="mt-6 list-disc space-y-1 pl-5 text-zinc-700">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
    </main>
  );
}
