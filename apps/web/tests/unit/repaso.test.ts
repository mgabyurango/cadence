import { describe, expect, it } from "vitest";
import { actualizarRepaso, filaDelDia, sumarDias, type Repaso } from "@/lib/academico/repaso";

const hoy = "2026-12-13";
const en = (r: Partial<Repaso>): Repaso => ({ estado: "en_consolidacion", intervaloIdx: 1, proximo: hoy, prioridad: false, ultimoPuntaje: 3, ...r });

describe("repaso por clave", () => {
  it("suma días sin líos de zona horaria", () => {
    expect(sumarDias("2026-12-31", 1)).toBe("2027-01-01");
  });
  it("en una lección la clave entra al repaso para mañana y no sube de estado", () => {
    const r = actualizarRepaso(null, 3, false, "leccion", hoy);
    expect(r).toMatchObject({ estado: "en_aprendizaje", intervaloIdx: 0, proximo: "2026-12-14", prioridad: false });
    expect(actualizarRepaso(en({ estado: "afianzada", intervaloIdx: 4 }), 3, false, "leccion", hoy).estado).toBe("afianzada");
  });
  it("una opción grave en la lección queda de primera en la fila", () => {
    expect(actualizarRepaso(null, 0, true, "leccion", hoy).prioridad).toBe(true);
  });
  it("con 3 sube de intervalo, con 2 se queda, con 0 o 1 vuelve a 1 día", () => {
    expect(actualizarRepaso(en({ intervaloIdx: 1 }), 3, false, "repaso", hoy)).toMatchObject({ intervaloIdx: 2, proximo: "2026-12-20", estado: "en_consolidacion" });
    expect(actualizarRepaso(en({ intervaloIdx: 2 }), 2, false, "repaso", hoy)).toMatchObject({ intervaloIdx: 2, proximo: "2026-12-20" });
    expect(actualizarRepaso(en({ intervaloIdx: 3 }), 1, false, "repaso", hoy)).toMatchObject({ intervaloIdx: 0, proximo: "2026-12-14", estado: "en_aprendizaje" });
  });
  it("queda afianzada con 3 en el repaso de 14 días y otra vez en el de 30", () => {
    const a14 = actualizarRepaso(en({ intervaloIdx: 3 }), 3, false, "repaso", hoy);
    expect(a14).toMatchObject({ intervaloIdx: 4, estado: "en_consolidacion" });
    expect(actualizarRepaso(a14, 3, false, "repaso", hoy)).toMatchObject({ estado: "afianzada", proximo: "2027-01-12" });
  });
  it("si estaba afianzada y falla, requiere refuerzo; una grave vuelve de primera", () => {
    const r = actualizarRepaso(en({ estado: "afianzada", intervaloIdx: 4 }), 0, true, "repaso", hoy);
    expect(r).toMatchObject({ estado: "requiere_refuerzo", intervaloIdx: 0, prioridad: true });
  });
  it("la fila del día pone primero las graves y luego las más atrasadas, máximo 6", () => {
    const p = [
      { id: "a", proximo: "2026-12-10", prioridad: false },
      { id: "b", proximo: "2026-12-13", prioridad: true },
      { id: "c", proximo: "2026-12-20", prioridad: true },
      ...Array.from({ length: 8 }, (_, i) => ({ id: `x${i}`, proximo: "2026-12-12", prioridad: false })),
    ];
    const fila = filaDelDia(p, hoy);
    expect(fila).toHaveLength(6);
    expect(fila.map((f) => f.id).slice(0, 2)).toEqual(["b", "a"]);
    expect(fila.some((f) => f.id === "c")).toBe(false);
  });
});
