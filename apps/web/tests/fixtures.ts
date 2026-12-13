import type { InformeContenido } from "@/lib/informes";

/** Un informe válido, como lo devuelve el ai-service. */
export const INFORME_OK: InformeContenido = {
  asunto: "SED: ¡superaron la meta!",
  titular: "La SED ya cumple la meta.",
  saludo: "Querido equipo:",
  dato_destacado: { cifra: "46", texto: "personas certificadas" },
  logros: [{ titulo: "Meta cumplida", detalle: "Certificaron a 46 personas." }],
  oportunidades: [{ titulo: "Sumar a quienes están a un paso", detalle: "37 tienen 2 sesiones.", accion: "Invitarlas el miércoles." }],
  proximo_paso: "Inviten a las 37 personas.",
  cierre: "Gracias.",
  texto_whatsapp: "🎉 ¡Meta cumplida!",
};
