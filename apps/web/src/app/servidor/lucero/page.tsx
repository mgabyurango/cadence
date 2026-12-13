import Link from "next/link";
import { ChatLucero } from "@/components/chat-lucero";

export default function Page() {
  return (
    <main className="mx-auto max-w-2xl p-8">
      <Link href="/" className="text-sm text-amber-700">← Inicio</Link>
      <h1 className="mt-4 mb-4 text-2xl font-semibold">Cuéntale a Lucero</h1>
      <ChatLucero />
    </main>
  );
}
