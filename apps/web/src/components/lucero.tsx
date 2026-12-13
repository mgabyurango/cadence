import Image from "next/image";

/**
 * Lucero, la mascota de Cuidadores de la Confianza. Usa siempre este componente (no el emoji ⭐ ni otra estrella)
 * y escoge la expresión según el momento. Reglas en CLAUDE.md → «Lucero (la mascota)».
 */
export const EXPRESIONES_LUCERO = {
  feliz: "Lucero feliz",
  emocionada: "Lucero emocionada",
  celebrando: "Lucero celebrando",
  logro: "Lucero con la bandera de la meta lograda",
  motivada: "Lucero motivada, guiñando un ojo",
  enamorada: "Lucero con ojos de corazón",
  sorprendida: "Lucero sorprendida",
  confundida: "Lucero confundida",
  pensativa: "Lucero pensativa",
  concentrada: "Lucero concentrada en su portátil",
  estudiando: "Lucero estudiando con gafas",
  cansada: "Lucero cansada",
  cafe: "Lucero con un café",
  ejercicio: "Lucero haciendo ejercicio",
  explorando: "Lucero explorando Bogotá",
  viajando: "Lucero de viaje",
} as const;

export type ExpresionLucero = keyof typeof EXPRESIONES_LUCERO;

export function Lucero({
  expresion = "feliz",
  tamano = 64,
  decorativa = true,
  className,
  prioridad = false,
}: {
  expresion?: ExpresionLucero;
  /** Lado en px (la imagen es cuadrada). */
  tamano?: number;
  /** true cuando el texto de al lado ya dice lo que pasa (lo normal): alt vacío. */
  decorativa?: boolean;
  className?: string;
  prioridad?: boolean;
}) {
  return (
    <Image
      src={`/lucero/${expresion}.png`}
      alt={decorativa ? "" : EXPRESIONES_LUCERO[expresion]}
      width={tamano}
      height={tamano}
      className={className}
      priority={prioridad}
    />
  );
}
