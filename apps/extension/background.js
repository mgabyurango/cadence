// Service worker: programa el aviso de pausa y abre la ventana de pausas al hacer clic.
import { INTERVALO_INICIAL, intervaloValido, mensajeAviso } from "./pausas.js";

const ALARMA = "pausa-lucero";
const AVISO = "aviso-lucero";

async function programar() {
  const { intervalo } = await chrome.storage.local.get({ intervalo: INTERVALO_INICIAL });
  const minutos = intervaloValido(intervalo);
  await chrome.alarms.clear(ALARMA);
  if (minutos > 0) await chrome.alarms.create(ALARMA, { delayInMinutes: minutos, periodInMinutes: minutos });
}

function abrirPausas() {
  chrome.windows.create({ url: "popup.html?ventana=1", type: "popup", width: 400, height: 640, focused: true });
}

chrome.runtime.onInstalled.addListener(programar);
chrome.runtime.onStartup.addListener(programar);
chrome.storage.onChanged.addListener((cambios, area) => {
  if (area === "local" && "intervalo" in cambios) programar();
});

chrome.alarms.onAlarm.addListener(async (alarma) => {
  if (alarma.name !== ALARMA) return;
  const { avisos = 0 } = await chrome.storage.local.get("avisos");
  await chrome.storage.local.set({ avisos: avisos + 1 });
  chrome.notifications.create(AVISO, {
    type: "basic",
    iconUrl: "lucero/cansada.png",
    title: "Lucero",
    message: mensajeAviso(avisos),
    buttons: [{ title: "Hacer una pausa" }, { title: "Ahora no" }],
    priority: 1,
  });
});

chrome.notifications.onClicked.addListener((id) => {
  if (id !== AVISO) return;
  chrome.notifications.clear(id);
  abrirPausas();
});

chrome.notifications.onButtonClicked.addListener((id, boton) => {
  if (id !== AVISO) return;
  chrome.notifications.clear(id);
  if (boton === 0) abrirPausas();
});
