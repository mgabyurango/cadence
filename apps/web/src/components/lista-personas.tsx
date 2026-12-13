// Tabla de personas para seguimiento (Secretaría y enlace de entidad).

import Link from "next/link";
import { Lucero } from "@/components/lucero";
import { fmt } from "@/components/tablero-ui";
import { type Estado, NIVEL_CERTIFICABLE, type PersonaLista } from "@/lib/tablero";

export const NOMBRE_ESTADO: Record<Estado, string> = {
  a_un_paso: "A un paso de su diploma",
  listos: "Cumplen los requisitos, sin diploma",
  certificados: "Certificados",
  una: "En curso",
  sin_iniciar: "Sin iniciar",
};

function etiqueta(p: PersonaLista) {
  if (p.certificado) return "Certificado";
  if (p.n >= NIVEL_CERTIFICABLE) return "Cumple los requisitos";
  if (p.n === 2) return "A un paso de su diploma";
  if (p.n === 1) return "En curso";
  return "Sin iniciar";
}

export function ListaPersonas({ personas, anio, verEntidad = true }: { personas: PersonaLista[]; anio: number; verEntidad?: boolean }) {
  if (personas.length === 0)
    return (
      <div className="flex items-center gap-4 py-6">
        <Lucero expresion="pensativa" tamano={64} />
        <p className="text-sm text-tinta-suave">No hay personas con estos filtros.</p>
      </div>
    );
  return (
    <div className="max-h-[640px] overflow-auto">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-papel text-left text-xs font-bold tracking-wider text-tinta-suave uppercase">
          <tr>
            <th className="py-2 pr-3 font-medium">Nombre</th>
            {verEntidad && <th className="py-2 pr-3 font-medium">Entidad</th>}
            <th className="py-2 pr-3 text-right font-medium">Nivel {anio}</th>
            {verEntidad && <th className="py-2 pr-3 font-medium">Avance</th>}
            <th className="py-2 pr-3 font-medium">Estado</th>
            <th className="py-2 font-medium">Última sesión</th>
          </tr>
        </thead>
        <tbody>
          {personas.map((p) => (
            <tr key={p.persona_id} className="border-t border-linea hover:bg-lucero-claro">
              <td className="py-2 pr-3">
                <Link href={`/secretaria/personas/${p.persona_id}?anio=${anio}`} className="hover:text-ladrillo hover:underline">{p.nombre}</Link>
              </td>
              {verEntidad && <td className="py-2 pr-3 text-tinta-suave">{p.entidad}</td>}
              <td className="py-2 pr-3 text-right tabular-nums">{fmt(p.n)}</td>
              {verEntidad && <td className="py-2 pr-3">
                <span className="flex gap-1" aria-label={`Nivel ${Math.min(p.n, NIVEL_CERTIFICABLE)} de ${NIVEL_CERTIFICABLE}`}>
                  {Array.from({ length: NIVEL_CERTIFICABLE }, (_, i) => (
                    <span key={i} className={`h-2 w-6 rounded-full ${i < p.n ? "bg-ladrillo" : "bg-linea"}`} />
                  ))}
                </span>
              </td>}
              <td className="whitespace-nowrap py-2 pr-3">{etiqueta(p)}</td>
              <td className="whitespace-nowrap py-2 tabular-nums text-tinta-suave">{p.ultima ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {personas.length === 200 && <p className="mt-2 text-xs text-tinta-suave">Se muestran las primeras 200. Usa los filtros o la búsqueda para acotar.</p>}
    </div>
  );
}
