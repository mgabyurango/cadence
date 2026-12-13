import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CICLOS_RESPIRAR, DURACION_RESPIRAR, FASES_RESPIRAR, INTERVALO_INICIAL, INTERVALOS,
  faseRespirar, hoy, intervaloValido, mensajeAviso, pausasDeHoy, saludo, sumarPausa,
} from "../pausas.js";

test("la respiración dura un minuto y la exhalación es la fase más larga", () => {
  assert.equal(DURACION_RESPIRAR, 60);
  assert.equal(CICLOS_RESPIRAR, 5);
  const exhala = FASES_RESPIRAR[FASES_RESPIRAR.length - 1];
  assert.ok(FASES_RESPIRAR.every((f) => f.segundos <= exhala.segundos));
});

test("faseRespirar recorre las fases y termina", () => {
  assert.equal(faseRespirar(0).nombre, "Inhala por la nariz");
  assert.equal(faseRespirar(0).restante, 4);
  assert.equal(faseRespirar(4).nombre, "Sostén");
  assert.equal(faseRespirar(6.5).nombre, "Suelta despacio por la boca");
  assert.equal(faseRespirar(12).ciclo, 2);
  assert.equal(faseRespirar(59.9).ciclo, 5);
  assert.equal(faseRespirar(60), null);
  assert.equal(faseRespirar(-1), null);
  assert.equal(faseRespirar(Number.NaN), null);
});

test("intervaloValido solo acepta las opciones del menú", () => {
  for (const m of INTERVALOS) assert.equal(intervaloValido(m), m);
  assert.equal(intervaloValido(5), INTERVALO_INICIAL);
  assert.equal(intervaloValido(undefined), INTERVALO_INICIAL);
  assert.equal(intervaloValido("60"), INTERVALO_INICIAL);
});

test("los avisos rotan y nunca fallan", () => {
  assert.notEqual(mensajeAviso(0), mensajeAviso(1));
  assert.equal(mensajeAviso(0), mensajeAviso(5));
  assert.equal(typeof mensajeAviso(-3), "string");
  assert.equal(typeof mensajeAviso(Number.NaN), "string");
});

test("saludo según la hora", () => {
  assert.equal(saludo(7), "¡Buenos días!");
  assert.equal(saludo(15), "¡Buenas tardes!");
  assert.equal(saludo(21), "¡Buenas noches!");
});

test("el conteo de pausas se reinicia cada día", () => {
  assert.equal(hoy(new Date(2026, 11, 3, 23, 59)), "2026-12-03");
  let c = sumarPausa(undefined, "2026-12-13");
  c = sumarPausa(c, "2026-12-13");
  assert.deepEqual(c, { fecha: "2026-12-13", n: 2 });
  assert.equal(pausasDeHoy(c, "2026-12-13"), 2);
  assert.equal(pausasDeHoy(c, "2026-12-14"), 0);
  assert.deepEqual(sumarPausa(c, "2026-12-14"), { fecha: "2026-12-14", n: 1 });
});
