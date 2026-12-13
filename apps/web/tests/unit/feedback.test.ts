// Validación del análisis de comentarios que devuelve la IA (lib/feedback.ts).
import { describe, expect, it } from "vitest";
import { validarResultado } from "@/lib/feedback";

const OK = {
  temas: [{ tema: "Horario", frecuencia: 12, ejemplo: "Choca con la hora pico." }],
  acciones_sugeridas: [{ accion: "Mover la sesión", prioridad: "alta", justificacion: "12 comentarios" }],
};

describe("validarResultado", () => {
  it("acepta un análisis completo", () => expect(validarResultado(OK)).toBeNull());
  it("dice qué falta", () => {
    expect(validarResultado(null)).toBe("sin contenido");
    expect(validarResultado({ ...OK, temas: [] })).toBe("temas");
    expect(validarResultado({ ...OK, temas: [{ tema: "x" }] })).toBe("un tema");
    expect(validarResultado({ ...OK, acciones_sugeridas: [] })).toBe("acciones");
    expect(validarResultado({ ...OK, acciones_sugeridas: [{ accion: "x", prioridad: "urgente" }] })).toBe("una acción");
  });
});
