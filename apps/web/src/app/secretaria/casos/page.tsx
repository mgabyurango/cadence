import Link from "next/link";
import { connection } from "next/server";
import { requerirUsuario } from "@/lib/auth";
import { listarCasos } from "@/lib/casos";
import { ROLES } from "@/lib/roles";
import { RevisionCasos } from "@/components/revision-casos";

// Lee la base en cada visita.
export const instant = false;

export default async function Page() {
  await connection();
  await requerirUsuario(ROLES.secretaria);
  const casos = await listarCasos("en_revision");
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-5 py-8 sm:px-8">
      <Link href="/secretaria" className="text-sm font-bold text-ladrillo hover:underline">← Secretaría</Link>
      <h1 className="text-4xl leading-tight font-semibold">Casos por revisar ({casos.length})</h1>
      <RevisionCasos casos={casos} />
    </main>
  );
}
