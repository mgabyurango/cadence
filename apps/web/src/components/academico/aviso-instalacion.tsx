import { Lucero } from "@/components/lucero";

/** Se muestra cuando la base todavía no tiene el sistema académico v2. */
export function AvisoInstalacion() {
  return (
    <main className="mx-auto max-w-2xl p-6">
      <div className="flex items-start gap-4 rounded-2xl border border-[#E6E6E6] bg-white p-5">
        <Lucero expresion="confundida" tamano={72} prioridad />
        <div className="space-y-2 text-sm">
          <h1 className="text-xl font-semibold">Todavía no estoy lista aquí</h1>
          <p>A esta base de datos le falta el sistema académico (Fundamentos, diagnóstico y rutas).</p>
          <p className="text-[#5F5F5F]">
            Para instalarlo, copia el contenido de <code>scripts/railway/p2_instalar_todo.sql</code> y córrelo en el panel de Railway
            (Postgres → Database → Data → Query), o sigue el README.
          </p>
        </div>
      </div>
    </main>
  );
}
