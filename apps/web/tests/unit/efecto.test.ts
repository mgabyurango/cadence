// Diferencias en diferencias para proporciones (lib/efecto.ts).
import { describe, expect, it } from "vitest";
import { diferenciaEnDiferencias } from "@/lib/efecto";

const c = (n: number, casos: number) => ({ n, casos });

describe("diferenciaEnDiferencias", () => {
  it("resta el cambio del control al cambio del piloto, en puntos", () => {
    // piloto 10 % → 6 % (−4), control 10 % → 12 % (+2): efecto −6 pts
    const e = diferenciaEnDiferencias(c(1000, 100), c(1000, 60), c(1000, 100), c(1000, 120))!;
    expect(e.efecto).toBeCloseTo(-6, 5);
    expect(e.piloto).toEqual({ antes: 10, despues: 6 });
    expect(e.ic[0]).toBeLessThan(e.efecto);
    expect(e.ic[1]).toBeGreaterThan(e.efecto);
    expect(e.significativo).toBe(true);
  });

  it("con muestras chicas el intervalo cruza cero y no es significativo", () => {
    const e = diferenciaEnDiferencias(c(40, 4), c(40, 3), c(40, 4), c(40, 5))!;
    expect(e.significativo).toBe(false);
    expect(e.ic[0]).toBeLessThan(0);
    expect(e.ic[1]).toBeGreaterThan(0);
  });

  it("sin cambio en ninguno el efecto es cero", () => {
    expect(diferenciaEnDiferencias(c(500, 50), c(500, 50), c(500, 50), c(500, 50))!.efecto).toBeCloseTo(0, 10);
  });

  it("con menos de 30 respuestas en una celda no estima", () => {
    expect(diferenciaEnDiferencias(c(29, 3), c(500, 50), c(500, 50), c(500, 50))).toBeNull();
  });
});
