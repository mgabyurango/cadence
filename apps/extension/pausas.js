// Contenido y lógica pura de las pausas de Lucero. Sin APIs de Chrome: se prueba con `node --test`.

/** Respiración con exhalación más larga que la inhalación (ayuda a bajar la activación). 12 s por ciclo. */
export const FASES_RESPIRAR = [
  { nombre: "Inhala por la nariz", segundos: 4, escala: 1 },
  { nombre: "Sostén", segundos: 2, escala: 1 },
  { nombre: "Suelta despacio por la boca", segundos: 6, escala: 0.55 },
];
export const CICLOS_RESPIRAR = 5;
const CICLO = FASES_RESPIRAR.reduce((s, f) => s + f.segundos, 0);
export const DURACION_RESPIRAR = CICLO * CICLOS_RESPIRAR;

/** Fase de la respiración en el segundo `t` (0 = inicio). `null` cuando ya terminó. */
export function faseRespirar(t) {
  if (!Number.isFinite(t) || t < 0 || t >= DURACION_RESPIRAR) return null;
  const ciclo = Math.floor(t / CICLO);
  let dentro = t - ciclo * CICLO;
  for (const fase of FASES_RESPIRAR) {
    if (dentro < fase.segundos) {
      return { ...fase, ciclo: ciclo + 1, restante: Math.ceil(fase.segundos - dentro) };
    }
    dentro -= fase.segundos;
  }
  return null;
}

export const GROUNDING = [
  { numero: 5, texto: "cosas que puedes ver a tu alrededor" },
  { numero: 4, texto: "cosas que puedes tocar (la silla, el escritorio, tu ropa)" },
  { numero: 3, texto: "sonidos que alcanzas a oír" },
  { numero: 2, texto: "olores que notas, o dos que te gustan" },
  { numero: 1, texto: "cosa buena que pasó hoy" },
];

/** Pausa activa pensada para escritorio y call center. */
export const PAUSA_ACTIVA = [
  { texto: "Haz círculos con los hombros, hacia atrás", segundos: 20 },
  { texto: "Lleva la oreja hacia el hombro, suave, a cada lado", segundos: 20 },
  { texto: "Estira los brazos hacia arriba y entrelaza los dedos", segundos: 20 },
  { texto: "Abre y cierra las manos; gira las muñecas", segundos: 20 },
  { texto: "Mira algo lejano, por la ventana si puedes", segundos: 20 },
  { texto: "Ponte de pie y da unos pasos", segundos: 20 },
];

export const DEME_UN_MINUTO = {
  frase: "«Deme un minuto, consulto para darle una mejor respuesta».",
  texto: "No tienes que saberlo todo. Pedir un momento para confirmar es parte de atender bien: la persona prefiere una respuesta correcta a una rápida.",
};

/** Minutos entre avisos que se pueden escoger. 0 = sin avisos. */
export const INTERVALOS = [0, 45, 60, 90];
export const INTERVALO_INICIAL = 60;

export function intervaloValido(minutos) {
  return INTERVALOS.includes(minutos) ? minutos : INTERVALO_INICIAL;
}

const AVISOS = [
  "Llevas un buen rato atendiendo. ¿Respiramos un minuto?",
  "Una pausa corta ahora te deja atender mejor a la próxima persona.",
  "¿Hombros arriba? Dos minutos de pausa activa y seguimos.",
  "Recuerda: está bien decir «deme un minuto, consulto».",
  "Mira lejos 20 segundos. Tus ojos te lo agradecen.",
];

/** Mensaje del aviso número `n` (rota para no repetir siempre el mismo). */
export function mensajeAviso(n) {
  const i = ((Math.trunc(n) % AVISOS.length) + AVISOS.length) % AVISOS.length;
  return AVISOS[Number.isFinite(i) ? i : 0];
}

export function saludo(hora) {
  if (hora < 12) return "¡Buenos días!";
  if (hora < 19) return "¡Buenas tardes!";
  return "¡Buenas noches!";
}

/** Fecha local AAAA-MM-DD, para reiniciar el conteo de pausas cada día. */
export function hoy(fecha = new Date()) {
  const p = (x) => String(x).padStart(2, "0");
  return `${fecha.getFullYear()}-${p(fecha.getMonth() + 1)}-${p(fecha.getDate())}`;
}

/** Suma una pausa al conteo del día; si cambió el día, empieza en 1. */
export function sumarPausa(conteo, fecha) {
  return conteo && conteo.fecha === fecha ? { fecha, n: conteo.n + 1 } : { fecha, n: 1 };
}

export function pausasDeHoy(conteo, fecha) {
  return conteo && conteo.fecha === fecha ? conteo.n : 0;
}
