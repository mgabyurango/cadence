// Perfiles de la plataforma. Archivo sin dependencias de servidor: lo usan también componentes de cliente.

export type Rol = "servidor" | "enlace_entidad" | "equipo_central" | "admin";

/** Nombre que ve la gente. En la base, quien atiende a la ciudadanía es `servidor`. */
export const NOMBRE_ROL: Record<Rol, string> = {
  servidor: "Funcionario",
  enlace_entidad: "Enlace de entidad",
  equipo_central: "Secretaría General",
  admin: "Administración",
};

/** Prioridad al elegir el rol de una persona que tiene varios. */
export const PRIORIDAD: Rol[] = ["admin", "equipo_central", "enlace_entidad", "servidor"];

export const ROLES = {
  funcionario: ["servidor"] as Rol[],
  secretaria: ["equipo_central", "admin"] as Rol[],
  entidad: ["enlace_entidad", "equipo_central", "admin"] as Rol[],
};

export type Seccion = { href: string; titulo: string; desc: string; roles: Rol[] };

/** Menú principal. El QR ciudadano no aparece: lo abre la ciudadanía desde el QR, sin login. */
export const SECCIONES: Seccion[] = [
  { href: "/servidor/diagnostico", titulo: "Diagnóstico", desc: "Fundamentos, diagnóstico y tu ruta Cultivando Confianza", roles: ROLES.funcionario },
  { href: "/servidor/cursos", titulo: "Cursos", desc: "Oferta de cursos y sesiones abiertas para inscribirte", roles: ROLES.funcionario },
  { href: "/servidor/practica", titulo: "Práctica", desc: "Lecciones y casos reales para practicar hoy", roles: ROLES.funcionario },
  { href: "/servidor/lucero", titulo: "Cuéntale a Lucero", desc: "Convierte tu caso en una lección", roles: ROLES.funcionario },
  { href: "/servidor/perfil", titulo: "Mi perfil", desc: "Trayectoria, Puntos de Confianza y calificaciones", roles: ROLES.funcionario },
  { href: "/secretaria", titulo: "Secretaría General", desc: "Tablero de control: meta, entidades, personas e indicadores", roles: ROLES.secretaria },
  { href: "/secretaria/informes", titulo: "Informes", desc: "Informes motivadores para cada entidad, listos para enviar", roles: ROLES.secretaria },
  { href: "/secretaria/catalogo", titulo: "Catálogo", desc: "Cursos, cobertura por habilidad y agente de clasificación (equipo EHS)", roles: ROLES.secretaria },
  { href: "/secretaria/casos", titulo: "Casos por revisar", desc: "Casos que enviaron los funcionarios con Lucero", roles: ROLES.secretaria },
  { href: "/entidad", titulo: "Vista entidad", desc: "Avance de cada entidad, a quién invitar y qué falta", roles: ROLES.entidad },
];
