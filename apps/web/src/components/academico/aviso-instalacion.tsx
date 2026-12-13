import { Lucero } from "@/components/lucero";

/** Se muestra cuando la base todavía no tiene el sistema académico v2. */
export function AvisoInstalacion() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-8 sm:px-8">
      <div className="flex items-start gap-4 border-t-[3px] border-tinta pt-4">
        <Lucero expresion="confundida" tamano={72} prioridad />
        <div className="space-y-2 text-sm">
          <h1 className="text-2xl font-semibold">Todavía no estoy lista aquí</h1>
          <p>A esta base de datos le falta el sistema académico (Fundamentos, diagnóstico y rutas).</p>
          <p className="text-tinta-suave">
            Para instalarlo, copia el contenido de <code>scripts/railway/p2_instalar_todo.sql</code> y córrelo en el panel de Railway
            (Postgres → Database → Data → Query), o sigue el README.
          </p>
        </div>
      </div>
    </main>
  );
}
