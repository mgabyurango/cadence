import Link from "next/link";
import { connection } from "next/server";
import { listarCasos } from "@/lib/casos";
import { RevisionCasos } from "@/components/revision-casos";

// Lee la base en cada visita.
export const instant = false;

export default async function Page() {
  await connection();
  const casos = await listarCasos("en_revision");
  return (
    <main className="mx-auto max-w-3xl p-8">
      <Link href="/secretaria" className="text-sm text-amber-700">← Secretaría</Link>
      <h1 className="mt-4 mb-4 text-2xl font-semibold">Casos por revisar ({casos.length})</h1>
      <RevisionCasos casos={casos} />
    </main>
  );
}
