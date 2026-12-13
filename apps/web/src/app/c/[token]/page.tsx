import { PorConstruir } from "@/components/por-construir";

// Página que lee la base en cada visita: se renderiza al pedirla.
export const instant = false;

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <PorConstruir
      titulo={`Califica tu atención (${token})`}
      persona="Persona 2 (formulario) + Persona 3 (voz y resumen IA)"
      items={[
        "Buscar core.qr_servidor por token (sin mostrar documento del servidor)",
        "Mismas preguntas que las encuestas actuales: trato, claridad, tiempo, resuelto, recomendaría",
        "Comentario escrito o nota de voz → POST ai-service /calificacion/resumen",
        "Guardar en core.calificacion_ciudadana con servidor_certificado",
      ]}
    />
  );
}
