import { describe, expect, it } from "vitest";
import { fechaCorta, fechaHora, fechaLarga, numero } from "@/lib/formato";

describe("numero", () => {
  it("usa punto de miles y coma decimal", () => {
    expect(numero(1234567)).toBe("1.234.567");
    expect(numero(8.8, 1)).toBe("8,8");
    expect(numero(1350.456, 2)).toBe("1.350,46");
    expect(numero(0)).toBe("0");
  });
  it("maneja negativos y vacíos", () => {
    expect(numero(-1500)).toBe("-1.500");
    expect(numero(-0.01)).toBe("0");
    expect(numero(null)).toBe("—");
    expect(numero(undefined)).toBe("—");
    expect(numero(NaN)).toBe("—");
    expect(numero(Infinity)).toBe("—");
  });
});

describe("fechas en hora de Bogotá", () => {
  // 03:36 UTC del 13 de diciembre = 10:36 p. m. del 12 en Bogotá
  const iso = "2026-12-13T03:36:24.903939+00:00";
  it("convierte a Bogotá sin depender de la zona del equipo", () => {
    expect(fechaCorta(iso)).toBe("12 dic");
    expect(fechaLarga(iso)).toBe("12 de diciembre de 2026");
    expect(fechaHora(iso)).toBe("12 de diciembre de 2026, 10:36 p. m.");
  });
  it("acepta fechas sin hora (YYYY-MM-DD) sin correrse un día", () => {
    expect(fechaLarga("2026-03-01")).toBe("1 de marzo de 2026");
    expect(fechaCorta("2026-01-31")).toBe("31 ene");
  });
  it("mediodía y medianoche", () => {
    expect(fechaHora("2026-06-15T17:05:00Z")).toBe("15 de junio de 2026, 12:05 p. m.");
    expect(fechaHora("2026-06-15T05:00:00Z")).toBe("15 de junio de 2026, 12:00 a. m.");
  });
});
