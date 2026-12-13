import { afterEach, describe, expect, it, vi } from "vitest";
import { informeTexto } from "@/lib/informe-texto";
import { redactar, validarContenido } from "@/lib/informes";
import { INFORME_OK } from "../fixtures";



afterEach(() => vi.unstubAllGlobals());

describe("validarContenido", () => {
  it("acepta un informe completo", () => {
    expect(validarContenido(INFORME_OK)).toBeNull();
  });
  it("detecta lo que falta", () => {
    expect(validarContenido(null)).toBe("sin contenido");
    expect(validarContenido({ ...INFORME_OK, titular: " " })).toBe("titular");
    expect(validarContenido({ ...INFORME_OK, logros: [] })).toBe("logros");
    expect(validarContenido({ ...INFORME_OK, dato_destacado: { cifra: "", texto: "x" } })).toBe("dato_destacado");
    expect(validarContenido({ ...INFORME_OK, oportunidades: [{ titulo: "a", detalle: "b", accion: "" }] })).toBe("acción de una oportunidad");
  });
});

describe("redactar (llamada al ai-service)", () => {
  const respuesta = (status: number, body: unknown) =>
    vi.fn().mockResolvedValue(new Response(typeof body === "string" ? body : JSON.stringify(body), { status }));

  it("devuelve el informe y envía los hechos", async () => {
    const f = respuesta(200, INFORME_OK);
    vi.stubGlobal("fetch", f);
    const c = await redactar("SED", 2026, { certificadas: 46 }, "http://ia");
    expect(c.titular).toBe(INFORME_OK.titular);
    const [url, init] = f.mock.calls[0];
    expect(url).toBe("http://ia/entidad/informe");
    expect(JSON.parse(init.body)).toEqual({ entidad: "SED", anio: 2026, metricas: { certificadas: 46 } });
  });
  it("explica cuando el servicio de IA no está corriendo", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
    await expect(redactar("SED", 2026, {}, "http://ia")).rejects.toThrow(/No hay conexión con el servicio de IA/);
  });
  it("explica cuando el servicio de IA es una versión vieja (404)", async () => {
    vi.stubGlobal("fetch", respuesta(404, "Not Found"));
    await expect(redactar("SED", 2026, {}, "http://ia")).rejects.toThrow(/reinícialo/);
  });
  it("rechaza un informe incompleto", async () => {
    vi.stubGlobal("fetch", respuesta(200, { ...INFORME_OK, oportunidades: [] }));
    await expect(redactar("SED", 2026, {}, "http://ia")).rejects.toThrow(/incompleto \(oportunidades\)/);
  });
  it("muestra el error del servicio", async () => {
    vi.stubGlobal("fetch", respuesta(502, "Lucero no pudo"));
    await expect(redactar("SED", 2026, {}, "http://ia")).rejects.toThrow(/respondió 502: Lucero no pudo/);
  });
});

describe("informeTexto", () => {
  it("arma el texto plano para correo y copiar", () => {
    const t = informeTexto("SED", 2026, INFORME_OK);
    expect(t).toContain("La SED ya cumple la meta.");
    expect(t).toContain("SED · 2026");
    expect(t).toContain("46: personas certificadas");
    expect(t).toContain("✓ Meta cumplida. Certificaron a 46 personas.");
    expect(t).toContain("  → Invitarlas el miércoles.");
    expect(t).toContain("PRÓXIMO PASO: Inviten a las 37 personas.");
  });
});
