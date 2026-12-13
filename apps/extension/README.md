# Pausas de Lucero · extensión de navegador

Extensión Manifest V3 para **Chrome y Edge**, pensada para quienes atienden a la ciudadanía desde un escritorio (call center, back office). Es la tarea 3.7 de `TAREAS.md`.

## Qué hace

- **Respirar** (1 minuto): cinco respiraciones de 4 s para entrar, 2 s para sostener y 6 s para soltar, con un círculo que crece y se encoge.
- **Aterrizar: 5-4-3-2-1**: grounding paso a paso para volver al presente después de una atención difícil.
- **Pausa activa** (2 minutos): seis movimientos de 20 s que se pueden hacer sin pararse del puesto.
- **«Deme un minuto»**: el recordatorio de que está bien no saberlo todo y pedir un momento para consultar.
- **Avisos**: una notificación de Lucero cada 45, 60 o 90 minutos (o nunca; por defecto cada hora). Al hacer clic se abre la ventana de pausas.
- Cuenta las pausas del día y lo muestra en el inicio.

No se conecta a la plataforma, no pide login y no envía datos: todo queda en `chrome.storage.local` del navegador (intervalo, conteo del día). Permisos: `alarms`, `notifications`, `storage`.

## Probarla

1. Abre `chrome://extensions` (o `edge://extensions`).
2. Activa **Modo de desarrollador**.
3. **Cargar descomprimida** y escoge esta carpeta (`apps/extension`).
4. Fija a Lucero en la barra (ícono del rompecabezas → 📌).

Para ver un aviso sin esperar una hora: en `chrome://extensions`, en la tarjeta de la extensión, abre **service worker** y en la consola corre
`chrome.alarms.create("pausa-lucero", { when: Date.now() + 1000 })`.

## Archivos

| Archivo | Qué es |
|---|---|
| `manifest.json` | Manifiesto MV3 |
| `pausas.js` | Contenido y lógica pura (fases de respiración, avisos, conteo). Se prueba con `npm test` (`node --test`, sin dependencias) |
| `popup.html`, `popup.css`, `popup.js` | El popup; con `?ventana=1` se abre como ventana desde el aviso |
| `background.js` | Service worker: programa la alarma y muestra el aviso |
| `lucero/*.png` | Expresiones de Lucero (dibujo oficial), 256 px con fondo transparente: feliz (inicio), pensativa (respirar), sorprendida (aterrizar), ejercicio (pausa activa), confundida («deme un minuto»), celebrando (al terminar) y cansada (aviso). Recortadas de la hoja de personaje y limpias de restos de texto |
| `iconos/*.png` | Ícono de la barra (16, 32, 48 y 128 px), hecho con `lucero/feliz.png` |

Respeta `prefers-reduced-motion`: sin animación del círculo ni de la barra.
