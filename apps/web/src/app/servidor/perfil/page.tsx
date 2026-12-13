import { PorConstruir } from "@/components/por-construir";

export default function Page() {
  return (
    <PorConstruir
      titulo="Mi perfil"
      persona="Persona 2"
      items={[
        "analytics.v_servidor_resumen: sesiones, certificación, Luces, racha",
        "Mis calificaciones ciudadanas (privadas) + resumen de Lucero",
        "Mi liga de la semana y mi compicuidador",
      ]}
    />
  );
}
