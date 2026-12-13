import { PorConstruir } from "@/components/por-construir";

export default function Page() {
  return (
    <PorConstruir
      titulo="Diagnóstico"
      persona="Persona 2"
      items={[
        "Leer core.diagnostico_pregunta (versión v2026-1) y mostrar los 3 bloques",
        "Calcular puntajes por habilidad y por eje; guardar en core.diagnostico_resultado",
        "Clasificar nuevo / con_experiencia y generar core.ruta_item (3 cursos)",
        "Pantalla final: ruta + enlace a WhatsApp + compicuidador asignado",
      ]}
    />
  );
}
