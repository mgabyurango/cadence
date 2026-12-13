import { describe, expect, it } from "vitest";
import { diagnosticoEntidad } from "@/lib/diagnostico";

const ent = (meta: number, certificados: number, listos_sin_emitir = 0, a_un_paso = 0) => ({ meta, certificados, listos_sin_emitir, a_un_paso });

describe("diagnosticoEntidad", () => {
  it("cumple cuando llega a la meta", () => {
    const d = diagnosticoEntidad(ent(10, 12));
    expect(d.estado).toBe("cumple");
    expect(d.faltan).toBe(0);
  });
  it("se cierra con una sesión si los listos y los de 2 sesiones alcanzan", () => {
    const d = diagnosticoEntidad(ent(10, 6, 1, 5));
    expect(d.estado).toBe("cerca");
    expect(d.faltan).toBe(4);
    expect(d.accion).toBe("Emitir 1 certificado · 3 con 2 sesiones a 1 sesión más");
  });
  it("en riesgo si falta poca gente nueva", () => {
    const d = diagnosticoEntidad(ent(10, 5, 0, 2));
    expect(d.estado).toBe("riesgo");
    expect(d.accion).toContain("3 personas nuevas en ruta");
  });
  it("crítico si falta más de la mitad de la meta en gente nueva", () => {
    expect(diagnosticoEntidad(ent(28, 3, 0, 2)).estado).toBe("critico");
  });
  it("una entidad sin certificados ni avance es crítica", () => {
    const d = diagnosticoEntidad(ent(3, 0));
    expect(d.estado).toBe("critico");
    expect(d.accion).toBe("3 personas nuevas en ruta");
  });
});
