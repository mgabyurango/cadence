// Textos de la tabla "Metas del piloto: real vs. meta" (components/tablero/metas.tsx).
import { describe, expect, it } from "vitest";
import { brecha, filasMetas, valorConUnidad } from "@/components/tablero/metas";
import type { MetaReto } from "@/lib/tablero";

const base: MetaReto = {
  orden: 1, indicador: "x", nombre: "X", unidad: "%", sentido: "subir", valor: 40, linea_base: 0, meta: 45,
  cumple: false, cambio_pct: null, n: 100, periodo: "2026", fuente_valor: "simulado", fuente_base: "no existía", nota: "",
};

describe("metas del piloto", () => {
  it("dice cuánto falta según el sentido", () => {
    expect(brecha(base)).toBe("Faltan 5,0 pts");
    expect(brecha({ ...base, sentido: "bajar", valor: 6.5, meta: 5.2 })).toBe("Falta bajar 1,3 pts");
    expect(brecha({ ...base, unidad: "casos", valor: 3, meta: 150 })).toBe("Faltan 147 casos");
    expect(brecha({ ...base, valor: 50, cumple: true })).toBe("Cumple la meta");
  });

  it("sin meta muestra el cambio de la fórmula del reto; sin datos lo dice", () => {
    expect(brecha({ ...base, unidad: "puntos (1–5)", meta: null, cumple: null, cambio_pct: 0.4 })).toBe("Cambio +0,4 % (fórmula del reto)");
    expect(brecha({ ...base, valor: null, cumple: null })).toBe("Sin datos todavía");
  });

  it("formatea con la unidad", () => {
    expect(valorConUnidad(45, base)).toBe("45,0 %");
    expect(valorConUnidad(4.664, { ...base, unidad: "puntos (1–5)" })).toBe("4,66");
    expect(valorConUnidad(null, base)).toBe("—");
  });

  it("la versión en tabla tiene encabezado y una fila por indicador", () => {
    const t = filasMetas([base, { ...base, indicador: "y" }]);
    expect(t).toHaveLength(3);
    expect(t[1]).toEqual(["X", "40,0 %", "45,0 %", "0,0 %", "Faltan 5,0 pts", "simulado"]);
  });
});
