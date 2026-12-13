// Trayectoria de entrenamiento de una persona: la ve ella misma (Mi perfil) y la Secretaría (seguimiento).

import { EtiquetaSimulado, fmt, Tabla } from "@/components/tablero-ui";
import { avanceDiploma, trayectoria } from "@/lib/tablero";

const MODALIDAD: Record<string, string> = {
  presencial: "Presencial",
  virtual_sincronica: "Virtual en vivo",
  virtual_asincronica: "Virtual a su ritmo",
};

export async function Trayectoria({ personaId, anio, propia }: { personaId: string; anio: number; propia?: boolean }) {
  const [t, avance] = await Promise.all([trayectoria(personaId), avanceDiploma(personaId, anio)]);
  const av = avance ?? { n: 0, pasos_fundamentos: 0, ua_cultivando: 0, en_cultivando: false };
  if (!t) return <p className="text-sm text-[#5F5F5F]">No encontramos a esta persona.</p>;
  const { ficha, acciones, certificados } = t;
  const cert = certificados.find((c) => c.anio === anio);
  const simulado = acciones.some((a) => a.simulada);

  // Certificación v2: Fundamentos (10 pasos: 9 cursos + evaluación integradora) y luego Cultivando (12 UA).
  const total = av.en_cultivando ? 12 : 10;
  const hecho = Math.min(total, av.en_cultivando ? av.ua_cultivando : av.pasos_fundamentos);
  const faltan = Math.max(0, total - hecho);
  const programa = av.en_cultivando ? "Cultivando Confianza" : "Fundamentos de la Confianza";
  const unidad = av.en_cultivando ? "UA" : "pasos";
  const te = propia ? "te" : "le";

  const mensaje = cert
    ? `${propia ? "Estás certificada/o" : "Certificada/o"} en ${anio} desde el ${cert.fecha}.`
    : faltan === 0
      ? `${propia ? "Cumples" : "Cumple"} los requisitos de ${programa}: el diploma se emite al registrar la última aprobación.`
      : `En ${programa} ${propia ? "llevas" : "lleva"} ${fmt(hecho)} de ${total} ${unidad}; ${te} ${faltan === 1 ? "falta 1" : `faltan ${fmt(faltan)}`} para ${propia ? "tu" : "su"} diploma.`;

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-[#E6E6E6] bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-xl font-semibold text-[#1D1D1B]">{ficha.nombre}</h2>
            <p className="text-sm text-[#5F5F5F]">
              {ficha.entidad ?? "Sin entidad vigente"}{ficha.canal ? ` · canal ${ficha.canal}` : ""}{ficha.desde ? ` · atiende desde ${ficha.desde}` : ""}
            </p>
          </div>
          {simulado && <EtiquetaSimulado />}
        </div>

        <p className="mt-4 text-lg text-[#1D1D1B]">{avance ? mensaje : cert ? mensaje : "El avance hacia el diploma aparecerá cuando la base tenga el sistema académico."}</p>
        <div className="mt-3" aria-label={`${fmt(hecho)} de ${total} ${unidad} de ${programa}`}>
          <div className="h-3 overflow-hidden rounded-full bg-[#F5F5F2]">
            <div className="h-full rounded-full bg-[#C8102E]" style={{ width: `${(100 * hecho) / total}%` }} />
          </div>
          <p className="mt-1 text-sm text-[#5F5F5F]">{programa}: {fmt(hecho)} de {total} {unidad}{av.en_cultivando ? ` aprobadas en ${anio}` : ""}</p>
        </div>
        {certificados.length > 0 && (
          <p className="mt-3 text-sm text-[#5F5F5F]">
            Certificaciones: {certificados.map((c) => `${c.anio} (código ${c.codigo_verificacion})`).join(" · ")}
            {certificados.some((c) => c.anio < anio) && cert ? " · Cuidador/a recurrente" : ""}
          </p>
        )}
      </div>

      <div className="rounded-3xl border border-[#E6E6E6] bg-white p-5">
        <h3 className="mb-2 text-base font-semibold text-[#1D1D1B]">Sesiones de formación</h3>
        {acciones.length === 0 ? (
          <p className="text-sm text-[#5F5F5F]">Aún no hay sesiones registradas.</p>
        ) : (
          <Tabla
            cabeza={["ID", "Temática", "Ciclo", "Modalidad", "Fecha", "Cuenta"]}
            numericas={[2]}
            filas={acciones.map((a) => [
              `S${a.sesion_id}`,
              a.curso,
              a.ciclo ?? "—",
              MODALIDAD[a.modalidad] ?? a.modalidad,
              a.fecha,
              a.valida ? "Sí" : <span key="n" title="Conexión menor a 80 minutos">No · tiempo insuficiente</span>,
            ])}
          />
        )}
        <p className="mt-2 text-xs text-[#5F5F5F]">Fuente: lista QR en presenciales, informe de asistencia de Teams y Moodle. {fmt(acciones.length)} registros.</p>
      </div>
    </div>
  );
}
