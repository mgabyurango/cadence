import {
  CICLOS_RESPIRAR, DEME_UN_MINUTO, DURACION_RESPIRAR, GROUNDING, INTERVALO_INICIAL, PAUSA_ACTIVA,
  faseRespirar, hoy, intervaloValido, pausasDeHoy, saludo, sumarPausa,
} from "./pausas.js";

const $ = (id) => document.getElementById(id);
const enVentana = new URLSearchParams(location.search).has("ventana");
const sinMovimiento = matchMedia("(prefers-reduced-motion: reduce)").matches;
let temporizador = null;

function parar() {
  if (temporizador) clearInterval(temporizador);
  temporizador = null;
}

// Lucero cambia de expresión según la pausa.
const LUCERO = {
  inicio: ["feliz", null, "Soy Lucero. ¿Te tomas una pausa corta?"],
  respirar: ["pensativa", "Respira conmigo", "Despacio, sin forzar."],
  grounding: ["sorprendida", "Mira a tu alrededor", "Volvamos al aquí y al ahora."],
  activa: ["ejercicio", "¡A moverse!", "Tu cuerpo también atiende todo el día."],
  minuto: ["confundida", "Yo tampoco lo sé todo", "Y no pasa nada."],
  fin: ["celebrando", "¡Lo lograste!", "Nos vemos en la próxima pausa."],
};

function ir(vista) {
  parar();
  const [cara, titulo, dice] = LUCERO[vista];
  $("lucero").src = `lucero/${cara}.png`;
  $("saludo").textContent = titulo ?? saludo(new Date().getHours());
  $("dice").textContent = dice;
  for (const s of document.querySelectorAll(".vista")) s.hidden = s.id !== vista;
  if (vista === "respirar") prepararRespirar();
  if (vista === "grounding") prepararGrounding();
  if (vista === "activa") prepararActiva();
  if (vista === "inicio") mostrarConteo();
  const encabezado = $(vista).querySelector("h1");
  if (encabezado) {
    encabezado.tabIndex = -1;
    encabezado.focus();
  }
}

async function terminar() {
  parar();
  const fecha = hoy();
  const { conteo } = await chrome.storage.local.get("conteo");
  await chrome.storage.local.set({ conteo: sumarPausa(conteo, fecha) });
  ir("fin");
}

async function mostrarConteo() {
  const { conteo } = await chrome.storage.local.get("conteo");
  const n = pausasDeHoy(conteo, hoy());
  $("conteo").textContent = n === 0 ? "" : `Hoy llevas ${n} ${n === 1 ? "pausa" : "pausas"}. ⭐`;
}

// Respirar
function prepararRespirar() {
  $("fase").textContent = "Acomódate y suelta los hombros.";
  $("fase-detalle").textContent = "Cinco respiraciones: entra en 4, sostén 2, sale en 6.";
  $("respirar-empezar").hidden = false;
  $("circulo").style.transform = "scale(0.55)";
}

function empezarRespirar() {
  $("respirar-empezar").hidden = true;
  const inicio = Date.now();
  let anterior = null;
  const paso = () => {
    const t = (Date.now() - inicio) / 1000;
    const fase = faseRespirar(t);
    if (!fase) return terminar();
    if (fase.nombre !== anterior) {
      anterior = fase.nombre;
      $("fase").textContent = fase.nombre;
      const c = $("circulo");
      c.style.transitionDuration = sinMovimiento ? "0s" : `${fase.segundos}s`;
      c.style.transform = `scale(${fase.escala})`;
    }
    $("fase-detalle").textContent = `${fase.restante} s · respiración ${fase.ciclo} de ${CICLOS_RESPIRAR} · faltan ${Math.ceil(DURACION_RESPIRAR - t)} s`;
  };
  paso();
  temporizador = setInterval(paso, 250);
}

// Grounding
let gPaso = 0;
function prepararGrounding() {
  gPaso = 0;
  pintarGrounding();
}
function pintarGrounding() {
  const p = GROUNDING[gPaso];
  $("g-numero").textContent = String(p.numero);
  $("g-texto").textContent = `${p.numero} ${p.texto}`;
  $("g-siguiente").textContent = gPaso === GROUNDING.length - 1 ? "Terminar" : "Listo, siguiente";
}
function siguienteGrounding() {
  if (gPaso === GROUNDING.length - 1) return terminar();
  gPaso += 1;
  pintarGrounding();
}

// Pausa activa
function prepararActiva() {
  $("a-paso").textContent = "";
  $("a-texto").textContent = "Seis movimientos de 20 segundos. Muévete sin dolor.";
  $("a-barra").style.width = "0%";
  $("a-empezar").hidden = false;
}
function empezarActiva() {
  $("a-empezar").hidden = true;
  const total = PAUSA_ACTIVA.reduce((s, p) => s + p.segundos, 0);
  const inicio = Date.now();
  let anterior = -1;
  const paso = () => {
    const t = (Date.now() - inicio) / 1000;
    if (t >= total) return terminar();
    let acumulado = 0;
    let i = 0;
    while (t >= acumulado + PAUSA_ACTIVA[i].segundos) acumulado += PAUSA_ACTIVA[i++].segundos;
    if (i !== anterior) {
      anterior = i;
      $("a-texto").textContent = PAUSA_ACTIVA[i].texto;
    }
    $("a-paso").textContent = `${i + 1} de ${PAUSA_ACTIVA.length} · ${Math.ceil(acumulado + PAUSA_ACTIVA[i].segundos - t)} s`;
    $("a-barra").style.width = `${Math.min(100, (t / total) * 100)}%`;
  };
  paso();
  temporizador = setInterval(paso, 250);
}

// Inicio
async function iniciar() {
  $("saludo").textContent = saludo(new Date().getHours());
  $("m-frase").textContent = DEME_UN_MINUTO.frase;
  $("m-texto").textContent = DEME_UN_MINUTO.texto;
  if (enVentana) {
    document.body.classList.add("ventana");
    $("cerrar").hidden = false;
  }

  const { intervalo } = await chrome.storage.local.get({ intervalo: INTERVALO_INICIAL });
  $("intervalo").value = String(intervaloValido(intervalo));
  $("intervalo").addEventListener("change", (e) => {
    chrome.storage.local.set({ intervalo: intervaloValido(Number(e.target.value)) });
  });

  document.addEventListener("click", (e) => {
    const destino = e.target.closest("[data-ir]")?.dataset.ir;
    if (destino) ir(destino);
  });
  $("respirar-empezar").addEventListener("click", empezarRespirar);
  $("g-siguiente").addEventListener("click", siguienteGrounding);
  $("a-empezar").addEventListener("click", empezarActiva);
  $("cerrar").addEventListener("click", () => window.close());

  mostrarConteo();
}

iniciar();
