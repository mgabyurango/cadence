import { PorConstruir } from "@/components/por-construir";
import { requerirUsuario } from "@/lib/auth";
import { ROLES } from "@/lib/roles";

// Página que lee la base en cada visita: se renderiza al pedirla.
export const instant = false;

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requerirUsuario(ROLES.entidad);
  const { id } = await params;
  return (
    <PorConstruir
      titulo={`Vista de entidad #${id}`}
      persona="Persona 1"
      items={[
        "analytics.mv_entidad_avance: % de la planta certificado y meta del 10 %",
        "analytics.mv_entidad_calificacion_mes (n ≥ 5)",
        "Posición en analytics.v_ranking_entidades",
      ]}
    />
  );
}
