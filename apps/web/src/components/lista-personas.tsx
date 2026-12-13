// Tabla de personas para seguimiento (Secretaría y enlace de entidad).

import Link from "next/link";
import { fmt } from "@/components/tablero-ui";
import { type Estado, type PersonaLista, SESIONES_PARA_CERTIFICAR } from "@/lib/tablero";

export const NOMBRE_ESTADO: Record<Estado, string> = {
  a_un_paso: "A un paso (2 sesiones)",
  listos: "Listos, sin certificado emitido",
  certificados: "Certificados",
  una: "Con 1 sesión",
  sin_iniciar: "Sin iniciar",
};

function etiqueta(p: PersonaLista) {
  if (p.certificado) return "Certificado";
  if (p.n >= SESIONES_PARA_CERTIFICAR) return "Listo para certificar";
  if (p.n === 2) return "Le falta 1 sesión";
  if (p.n === 1) return "Le faltan 2 sesiones";
  return "Sin iniciar";
}

export function ListaPersonas({ personas, anio, verEntidad = true }: { personas: PersonaLista[]; anio: number; verEntidad?: boolean }) {
  if (personas.length === 0) return <p className="py-6 text-sm text-[#666666]">No hay personas con estos filtros.</p>;
  return (
    <div className="max-h-[640px] overflow-auto">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-white text-left text-xs text-[#666666]">
          <tr>
            <th className="py-2 pr-3 font-medium">Nombre</th>
            {verEntidad && <th className="py-2 pr-3 font-medium">Entidad</th>}
            <th className="py-2 pr-3 text-right font-medium">Sesiones {anio}</th>
            {verEntidad && <th className="py-2 pr-3 font-medium">Avance</th>}
            <th className="py-2 pr-3 font-medium">Estado</th>
            <th className="py-2 font-medium">Última sesión</th>
          </tr>
        </thead>
        <tbody>
          {personas.map((p) => (
            <tr key={p.persona_id} className="border-t border-[#e7e7e7] hover:bg-[#f9f9f9]">
              <td className="py-2 pr-3">
                <Link href={`/secretaria/personas/${p.persona_id}?anio=${anio}`} className="hover:text-[#1b64be] hover:underline">{p.nombre}</Link>
              </td>
              {verEntidad && <td className="py-2 pr-3 text-[#666666]">{p.entidad}</td>}
              <td className="py-2 pr-3 text-right tabular-nums">{fmt(p.n)}</td>
              {verEntidad && <td className="py-2 pr-3">
                <span className="flex gap-1" aria-label={`${Math.min(p.n, SESIONES_PARA_CERTIFICAR)} de ${SESIONES_PARA_CERTIFICAR}`}>
                  {Array.from({ length: SESIONES_PARA_CERTIFICAR }, (_, i) => (
                    <span key={i} className={`h-2 w-6 rounded-full ${i < p.n ? "bg-[#257de0]" : "bg-[#e7e7e7]"}`} />
                  ))}
                </span>
              </td>}
              <td className="whitespace-nowrap py-2 pr-3">{etiqueta(p)}</td>
              <td className="whitespace-nowrap py-2 tabular-nums text-[#666666]">{p.ultima ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {personas.length === 200 && <p className="mt-2 text-xs text-[#666666]">Se muestran las primeras 200. Usa los filtros o la búsqueda para acotar.</p>}
    </div>
  );
}
