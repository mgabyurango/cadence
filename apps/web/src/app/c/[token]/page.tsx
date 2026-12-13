/* eslint-disable @next/next/no-img-element -- símbolos SVG de /public/marca */
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Lucero } from "@/components/lucero";
import { guardarCalificacion, servidorPorToken } from "@/lib/calificacion";

// Página pública (sin sesión) que abre la ciudadanía desde el QR de quien la atendió. Lee la base en cada visita.
export const instant = false;

const NOTAS = [1, 2, 3, 4, 5];

export default async function Page({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ gracias?: string; error?: string }> }) {
  await connection();
  const { token } = await params;
  const { gracias, error } = await searchParams;
  const s = await servidorPorToken(token);

  async function enviar(form: FormData) {
    "use server";
    const srv = await servidorPorToken(token);
    if (!srv) redirect(`/c/${encodeURIComponent(token)}`);
    const trato = Number(form.get("trato"));
    if (!Number.isInteger(trato) || trato < 1 || trato > 5) redirect(`/c/${encodeURIComponent(token)}?error=trato`);
    const r = form.get("resuelto");
    const comentario = String(form.get("comentario") ?? "").trim().slice(0, 1000) || null;
    await guardarCalificacion(srv, { trato, resuelto: r === "si" ? true : r === "no" ? false : null, comentario });
    redirect(`/c/${encodeURIComponent(token)}?gracias=1`);
  }

  const cabecera = (titulo: string, sub?: string) => (
    <div className="relative overflow-hidden rounded-b-[28px] bg-lucero px-5 pt-5 pb-7">
      <img src="/marca/estela-cerro.svg" alt="" width={260} height={260} className="absolute -right-40 -bottom-48" />
      <div className="relative flex items-center gap-2">
        <img src="/marca/simbolo-tinta.svg" alt="" width={30} height={30} />
        <span className="font-display text-[13px] leading-none font-bold">Cuidadores<br />de la Confianza</span>
      </div>
      <h1 className="relative mt-4 text-[34px] leading-[1.02] font-semibold">{titulo}</h1>
      {sub && <p className="relative mt-2 text-[15px]">{sub}</p>}
    </div>
  );

  if (!s) {
    return (
      <main className="mx-auto min-h-screen max-w-md bg-papel">
        {cabecera("Este código no está activo")}
        <p className="flex items-center gap-3 p-5 text-[15px]">
          <Lucero expresion="confundida" tamano={56} /> Puede que el QR haya cambiado. Pide en el punto de atención el código vigente.
        </p>
      </main>
    );
  }

  if (gracias) {
    return (
      <main className="mx-auto min-h-screen max-w-md bg-papel">
        {cabecera("¡Gracias!", `Tu calificación ya le llegó a ${s.nombre} y a la Secretaría General de Bogotá.`)}
        <div className="flex items-center gap-4 p-5">
          <Lucero expresion="enamorada" tamano={88} decorativa={false} />
          <p className="text-[15px] leading-relaxed">Con lo que nos cuentas decidimos en qué entrenar a quienes atienden en Bogotá.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col bg-papel">
      {cabecera(`¿Cómo te atendió ${s.nombre}?`, `${s.entidad} · Son 20 segundos y no pedimos tus datos.`)}
      <form action={enviar} className="flex flex-1 flex-col gap-6 px-5 py-6">
        <fieldset className="space-y-2.5">
          <legend className="mb-2.5 font-display text-[17px] font-semibold">¿Cómo fue el trato?</legend>
          <div className="grid grid-cols-5 gap-2">
            {NOTAS.map((n) => (
              <label key={n} className="relative">
                <input type="radio" name="trato" value={n} required className="peer sr-only" />
                <span className="flex h-14 cursor-pointer items-center justify-center rounded-2xl bg-white font-display text-xl peer-checked:bg-tinta peer-checked:font-semibold peer-checked:text-lucero peer-focus-visible:ring-2 peer-focus-visible:ring-ladrillo">
                  {n}
                </span>
              </label>
            ))}
          </div>
          <div className="flex justify-between text-xs text-tinta-suave"><span>Muy malo</span><span>Excelente</span></div>
          {error === "trato" && <p className="text-sm font-bold text-ladrillo">Escoge una nota de 1 a 5.</p>}
        </fieldset>

        <fieldset className="space-y-2.5">
          <legend className="mb-2.5 font-display text-[17px] font-semibold">¿Te resolvieron lo que necesitabas?</legend>
          <div className="grid grid-cols-2 gap-2">
            {[["si", "Sí"], ["no", "No"]].map(([v, t]) => (
              <label key={v} className="relative">
                <input type="radio" name="resuelto" value={v} className="peer sr-only" />
                <span className="flex h-12 cursor-pointer items-center justify-center rounded-full bg-white font-display text-base peer-checked:bg-tinta peer-checked:font-semibold peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-ladrillo">
                  {t}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="space-y-2">
          <label htmlFor="comentario" className="font-display text-[17px] font-semibold">
            ¿Algo que quieras contarle? <span className="font-sans text-sm font-normal text-tinta-suave">Opcional</span>
          </label>
          <textarea id="comentario" name="comentario" rows={3} maxLength={1000} placeholder="Escribe aquí" className="w-full resize-none rounded-2xl bg-white px-4 py-3 text-[15px]" />
        </div>

        <div className="mt-auto space-y-2.5">
          <button className="h-14 w-full rounded-full bg-ladrillo font-display text-[17px] font-semibold text-white hover:bg-ladrillo-oscuro">Enviar calificación</button>
          <p className="text-center text-xs leading-relaxed text-tinta-suave">Llega a la Secretaría General de Bogotá y sirve para decidir en qué entrenar.</p>
        </div>
      </form>
    </main>
  );
}
