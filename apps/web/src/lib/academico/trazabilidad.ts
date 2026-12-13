// Verificación de las 19 situaciones del diagnóstico v2 contra los documentos institucionales (revisión de dic 2026):
// - Excel "Diagnóstico y cronograma de Entrenamiento 2026" (hojas CI, TC, AC; número de fila de Excel)
// - Manual de Servicio a la Ciudadanía v3, cap. II (canales) y cap. III (protocolos diferenciales y situaciones específicas), nov 2025
// La revisión compara el TEMA de cada fila citada y si la opción con 3 puntos coincide con lo que pide el Manual.
// No reemplaza la validación del equipo EHS ni un piloto.

export type Revision = "coherente" | "parcial" | "no_coincide";
export type Verificacion = {
  pregunta: string;
  familia: string;
  referencias: { ref: string; revision: Revision; nota: string }[];
  manual: { ref: string; revision: Revision; nota: string } | null; // respaldo de la respuesta de 3 puntos
};

export const VERIFICACION: Verificacion[] = [
  { pregunta: "Q01", familia: "TEC-01", referencias: [
      { ref: "CI 4", revision: "coherente", nota: "Competencias institucionales" },
      { ref: "CI 32–33", revision: "coherente", nota: "Oferta y competencias de las entidades" },
      { ref: "TC 3", revision: "coherente", nota: "Conociendo la oferta distrital" }],
    manual: { ref: "Cap. II, canal presencial y telefónico", revision: "coherente", nota: "Si no compete, remitir a la entidad encargada e informar datos de contacto y horario" } },
  { pregunta: "Q02", familia: "TEC-02", referencias: [{ ref: "TC 7", revision: "coherente", nota: "Protocolos de servicio, Manual v3" }],
    manual: { ref: "Cap. II, recomendaciones generales y canal virtual", revision: "coherente", nota: "Lenguaje claro, verificar comprensión, ofrecer alternativas por otros canales" } },
  { pregunta: "Q03", familia: "TEC-03", referencias: [
      { ref: "CI 2–3", revision: "coherente", nota: "Bogotá Te Escucha; gestión de peticiones" },
      { ref: "CI 22", revision: "coherente", nota: "Peticiones con lenguaje claro" },
      { ref: "TC 9", revision: "coherente", nota: "Gestión de peticiones ciudadanas" }],
    manual: { ref: "Cap. II, respuesta en canal presencial", revision: "coherente", nota: "Si se registra una petición, dar el número de radicado y explicar el seguimiento" } },
  { pregunta: "Q04", familia: "TEC-04", referencias: [
      { ref: "CI 6, 10", revision: "coherente", nota: "Lenguaje claro" },
      { ref: "CI 12", revision: "coherente", nota: "Accesibilidad" },
      { ref: "CI 28", revision: "coherente", nota: "Lenguaje no verbal" },
      { ref: "TC 8", revision: "coherente", nota: "Comunicación efectiva y lenguaje claro" }],
    manual: { ref: "Cap. II, recomendaciones generales", revision: "coherente", nota: "Evitar tecnicismos y confirmar que la información quedó clara" } },
  { pregunta: "Q05", familia: "TEC-05", referencias: [
      { ref: "CI 32", revision: "coherente", nota: "Herramientas de búsqueda de oferta actualizada" },
      { ref: "TC 3", revision: "coherente", nota: "Ciclo 2: herramientas tecnológicas para consultar la oferta" }],
    manual: null },
  { pregunta: "Q06", familia: "TEC-06", referencias: [
      { ref: "CI 3", revision: "parcial", nota: "Normatividad de peticiones, no de excepciones" },
      { ref: "CI 34", revision: "coherente", nota: "Políticas públicas distritales" },
      { ref: "AC 6", revision: "no_coincide", nota: "La fila es Equipamiento urbano - POT (Hábitat). Cambiar por TC 7 o quitar" }],
    manual: null },
  { pregunta: "Q07", familia: "SOC-01", referencias: [
      { ref: "CI 16", revision: "coherente", nota: "Tema 1: autoconciencia (emociones, límites, sesgos)" },
      { ref: "CI 23, 29", revision: "coherente", nota: "Emociones e inteligencia emocional" },
      { ref: "TC 20", revision: "coherente", nota: "Reconocimiento y manejo de emociones" }],
    manual: { ref: "Cap. III, 2.6 sobrecarga emocional del servidor", revision: "coherente", nota: "Reconocer la emoción antes de seguir" } },
  { pregunta: "Q08", familia: "SOC-02", referencias: [
      { ref: "CI 23, 29", revision: "coherente", nota: "Emociones; paciencia en alta presión" },
      { ref: "TC 20–21", revision: "coherente", nota: "Manejo de emociones e incertidumbre en alta demanda" }],
    manual: { ref: "Cap. III, 2.6 sobrecarga emocional del servidor", revision: "coherente", nota: "Respirar, reconocer la emoción, pedir relevo o apoyo" } },
  { pregunta: "Q09", familia: "SOC-03", referencias: [
      { ref: "CI 21", revision: "coherente", nota: "Espacio del cuidado propio" },
      { ref: "CI 23, 29", revision: "coherente", nota: "Autocuidado; salud mental" },
      { ref: "TC 23", revision: "coherente", nota: "Autocuidado para una atención sostenida" }],
    manual: { ref: "Cap. III, 2.6", revision: "coherente", nota: "Pedir acompañamiento psicosocial si el impacto persiste" } },
  { pregunta: "Q10", familia: "SOC-04", referencias: [
      { ref: "CI 16", revision: "coherente", nota: "Tema 2: comprensión del otro y de los contextos" },
      { ref: "CI 29", revision: "parcial", nota: "Menciona la empatía" },
      { ref: "TC 30", revision: "coherente", nota: "Escucha activa y lectura de necesidades" }],
    manual: { ref: "Cap. II, atención en canal presencial", revision: "coherente", nota: "No sacar conclusiones precipitadas y reformular los hechos importantes" } },
  { pregunta: "Q11", familia: "SOC-05", referencias: [
      { ref: "CI 16", revision: "coherente", nota: "Tema 3: relacionamiento y construcción de confianza" },
      { ref: "CI 28–29", revision: "parcial", nota: "Comunicación no verbal; inteligencia emocional" }],
    manual: { ref: "Cap. III, 2.7 personas alteradas", revision: "coherente", nota: "Frases de contención y no prometer lo que no está en sus manos" } },
  { pregunta: "Q12", familia: "SOC-06", referencias: [
      { ref: "CI 23", revision: "coherente", nota: "Primeros auxilios psicológicos y contención" },
      { ref: "TC 22", revision: "coherente", nota: "Primeros auxilios psicológicos" }],
    manual: { ref: "Cap. III, 2.5 crisis emocional de la ciudadanía", revision: "coherente", nota: "Espacio privado, escucha activa, sin presionar, pedir apoyo especializado y no dejar sola a la persona" } },
  { pregunta: "Q13", familia: "EST-01", referencias: [
      { ref: "CI 8", revision: "coherente", nota: "Enfoque de género y migrantes con aliados" },
      { ref: "CI 19, 27, 31", revision: "coherente", nota: "Grupos poblacionales y enfoque diferencial" },
      { ref: "CI 35–38", revision: "coherente", nota: "Protocolos por enfoque" }],
    manual: { ref: "Cap. III, 1.10 discapacidad y 1.9 personas mayores", revision: "coherente", nota: "Dirigirse a la persona y no a su acompañante o intérprete" } },
  { pregunta: "Q14", familia: "EST-02", referencias: [
      { ref: "CI 20", revision: "coherente", nota: "Personas agresivas y resolución de conflictos" },
      { ref: "TC 32", revision: "coherente", nota: "Manejo de conflictos y situaciones difíciles" }],
    manual: { ref: "Cap. III, 2.7 personas alteradas", revision: "coherente", nota: "No subir el tono, validar la molestia, buscar soluciones realistas y pedir apoyo" } },
  { pregunta: "Q15", familia: "EST-03", referencias: [{ ref: "CI 24", revision: "coherente", nota: "Protocolos en situaciones imprevistas" }],
    manual: { ref: "Cap. III, 2.2 caída de canales tecnológicos", revision: "coherente", nota: "Informar de inmediato, ofrecer alternativas y notificar al coordinador" } },
  { pregunta: "Q16", familia: "EST-04", referencias: [
      { ref: "CI 25", revision: "coherente", nota: "Liderazgo y vocación del servicio" },
      { ref: "CI 13, 15", revision: "parcial", nota: "Servidor polivalente y sensibilización de informadores: relación indirecta" },
      { ref: "TC 10", revision: "coherente", nota: "Liderazgo en el servicio (ciclo 3)" }],
    manual: null },
  { pregunta: "Q17", familia: "EST-05", referencias: [
      { ref: "CI 11", revision: "coherente", nota: "Expertos del servicio: innovación" },
      { ref: "CI 26", revision: "coherente", nota: "Bootcamp de experiencia de usuario" },
      { ref: "AC 14", revision: "coherente", nota: "Comunidad de práctica: diseño experimental" }],
    manual: null },
  { pregunta: "Q18", familia: "EST-06", referencias: [
      { ref: "CI 5", revision: "coherente", nota: "Modelo de seguimiento y evaluación" },
      { ref: "CI 26", revision: "parcial", nota: "Medir experiencia de usuario" },
      { ref: "AC 15", revision: "coherente", nota: "Socialización del modelo de seguimiento" }],
    manual: null },
  { pregunta: "Q19", familia: "EST-07", referencias: [
      { ref: "CI 7", revision: "coherente", nota: "CADES con vocación: articulación entre áreas" },
      { ref: "CI 16, 21", revision: "coherente", nota: "Atención en territorio; PreFerias y Ferias" },
      { ref: "AC 11–13", revision: "coherente", nota: "PreFerias y Ferias a tu Servicio" }],
    manual: null },
];

export function resumenVerificacion() {
  const refs = VERIFICACION.flatMap((v) => v.referencias);
  const cuenta = (r: Revision) => refs.filter((x) => x.revision === r).length;
  return { coherente: cuenta("coherente"), parcial: cuenta("parcial"), no_coincide: cuenta("no_coincide"), conManual: VERIFICACION.filter((v) => v.manual).length };
}
