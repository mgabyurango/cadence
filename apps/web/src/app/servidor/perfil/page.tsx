import { PorConstruir } from "@/components/por-construir";
import { requerirUsuario } from "@/lib/auth";
import { ROLES } from "@/lib/roles";

export const instant = false;

export default async function Page() {
  await requerirUsuario(ROLES.funcionario);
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
