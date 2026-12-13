import { AI_URL } from "@/lib/ai";

// Proxy al ai-service: la web nunca llama al modelo directamente.
export async function POST(request: Request) {
  const body = await request.text();
  const res = await fetch(`${AI_URL}/lucero/caso`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });
  return new Response(await res.text(), { status: res.status, headers: { "content-type": "application/json" } });
}
