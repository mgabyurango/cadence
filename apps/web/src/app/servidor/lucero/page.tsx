import { PorConstruir } from "@/components/por-construir";

export default function Page() {
  return (
    <PorConstruir
      titulo="Cuéntale a Lucero"
      persona="Persona 3"
      items={[
        "Chat que llama a POST /api/lucero/caso con el historial { mensajes: [{rol, texto}] }",
        "Cuando listo = true, mostrar la vista previa del caso y guardarlo en core.caso (estado en_revision)",
        "Consola de aprobación para el equipo / enlace → estado publicado + 150 Luces al autor",
      ]}
    />
  );
}
