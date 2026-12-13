import { describe, expect, it } from "vitest";
import { boletinHtml, boletinWhatsapp, limpiarContenido, lineaSesion, quitarReconocimiento, type BoletinContenido, type HechosBoletin } from "@/lib/boletin-contenido";
import { diaHora } from "@/lib/formato";

const H: HechosBoletin = {
  semana_iso: "2026-W50",
  periodo: { desde: "2026-11-13", hasta: "2026-12-13" },
  totales: { certificaciones_nuevas: 40 },
  proximas_sesiones: [
    { id: 9, curso: "Lenguaje claro", ciclo: 1, modalidad: "presencial", inicio: "2027-01-13T14:00:00Z", duracion_min: 120, anfitriona: "SED", cupo: 30, inscritos: 12, inscripcion_url: "https://bookings.demo.confia/sesion/9" },
  ],
  entidades_candidatas: [{ ref: "entidad:12", nombre: "Secretaría de Educación" }],
  personas_candidatas: [{ ref: "persona:1", nombre: "Daniela, de Hacienda" }],
  compis_candidatos: [{ ref: "pareja:7", nombre: "Ana y Laura, de Hábitat" }],
  datos_simulados: true,
};

const IA = {
  asunto: "Lo que viene", titulo: "¡Arrancamos!", introduccion: "Estoy feliz.", invitacion: "Inscríbete.",
  reconocimientos_entidades: [{ ref: "entidad:12", motivo: "Certificaron a 40." }, { ref: "entidad:99", motivo: "Inventada." }],
  reconocimientos_personas: [{ ref: "persona:1", motivo: "Compartió 6 casos." }, { ref: "persona:1", motivo: "Repetida." }],
  reconocimientos_compis: [{ ref: "pareja:7", motivo: "Practicaron juntas." }],
  tip_lucero: "Respira.", cierre: "Gracias.",
};

describe("boletín", () => {
  it("solo deja reconocimientos de candidatos reales y sin repetir", () => {
    const r = limpiarContenido(IA, H);
    if ("error" in r) throw new Error(r.error);
    expect(r.contenido.reconocimientos_entidades.map((x) => x.ref)).toEqual(["entidad:12"]);
    expect(r.contenido.reconocimientos_personas).toHaveLength(1);
    expect(r.descartados).toBe(2);
  });

  it("máximo 3 por tipo y pide los textos obligatorios", () => {
    const muchos = { ...H, entidades_candidatas: [1, 2, 3, 4].map((i) => ({ ref: `entidad:${i}`, nombre: `E${i}` })) };
    const r = limpiarContenido({ ...IA, reconocimientos_entidades: [1, 2, 3, 4].map((i) => ({ ref: `entidad:${i}`, motivo: "ok" })) }, muchos);
    expect("error" in r ? 0 : r.contenido.reconocimientos_entidades.length).toBe(3);
    expect(limpiarContenido({ ...IA, invitacion: " " }, H)).toEqual({ error: "invitacion" });
    expect(limpiarContenido(null, H)).toEqual({ error: "sin contenido" });
  });

  it("quitar un reconocimiento no toca los demás", () => {
    const c = quitarReconocimiento(IA as BoletinContenido, "compis", "pareja:7");
    expect(c.reconocimientos_compis).toEqual([]);
    expect(c.reconocimientos_entidades).toHaveLength(2);
  });

  it("las sesiones salen con fecha, lugar y cupos calculados por la plataforma", () => {
    expect(diaHora("2027-01-13T14:00:00Z")).toBe("miércoles 13 de enero, 9:00 a. m.");
    expect(lineaSesion(H.proximas_sesiones[0])).toBe("miércoles 13 de enero, 9:00 a. m. · Presencial en SED · 18 cupos libres");
  });

  it("WhatsApp y correo llevan el enlace de inscripción y los nombres de la plataforma", () => {
    const r = limpiarContenido(IA, H);
    if ("error" in r) throw new Error(r.error);
    const w = boletinWhatsapp(r.contenido, H);
    expect(w).toContain("Inscríbete: https://bookings.demo.confia/sesion/9");
    expect(w).toContain("*Daniela, de Hacienda*: Compartió 6 casos.");
    const html = boletinHtml(r.contenido, H, "https://confia.example");
    expect(html).toContain('href="https://bookings.demo.confia/sesion/9"');
    expect(html).toContain("https://confia.example/lucero/emocionada.png");
    expect(html).toContain("datos simulados");
    expect(boletinHtml({ ...r.contenido, titulo: "<b>x</b>" }, H, "")).toContain("&lt;b&gt;x&lt;/b&gt;");
  });
});
