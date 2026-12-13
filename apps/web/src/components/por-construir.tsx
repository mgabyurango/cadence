import Link from "next/link";

export function PorConstruir({ titulo, persona, items }: { titulo: string; persona: string; items: string[] }) {
  return (
    <main className="mx-auto max-w-2xl p-8">
      <Link href="/" className="text-sm text-amber-700">← Inicio</Link>
      <h1 className="mt-4 text-2xl font-semibold">{titulo}</h1>
      <p className="mt-2 text-sm text-zinc-500">Por construir · {persona} · ver TAREAS.md</p>
      <ul className="mt-6 list-disc space-y-1 pl-5 text-zinc-700">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
    </main>
  );
}
