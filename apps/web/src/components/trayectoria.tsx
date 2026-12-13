// Trayectoria de entrenamiento de una persona: la ve ella misma (Mi perfil) y la Secretaría (seguimiento).

import { EtiquetaSimulado, fmt, Tabla } from "@/components/tablero-ui";
import { SESIONES_PARA_CERTIFICAR, trayectoria } from "@/lib/tablero";

const MODALIDAD: Record<string, string> = {
  presencial: "Presencial",
  virtual_sincronica: "Virtual en vivo",
  virtual_asincronica: "Virtual a su ritmo",
};

export async function Trayectoria({ personaId, anio, propia }: { personaId: string; anio: number; propia?: boolean }) {
  const t = await trayectoria(personaId);
  if (!t) return <p className="text-sm text-[#5F5F5F]">No encontramos a esta persona.</p>;
  const { ficha, acciones, certificados } = t;
  const delAnio = acciones.filter((a) => a.anio === anio);
  const validas = delAnio.filter((a) => a.valida).length;
  const cert = certificados.find((c) => c.anio === anio);
  const faltan = Math.max(0, SESIONES_PARA_CERTIFICAR - validas);
  const tu = propia ? "Tienes" : "Tiene";
  const simulado = acciones.some((a) => a.simulada);

  const mensaje = cert
    ? `${propia ? "Estás certificada/o" : "Certificada/o"} en ${anio} desde el ${cert.fecha}.`
    : faltan === 0
      ? `${tu} ${validas} acciones completas: ${propia ? "ya cumples para certificarte" : "ya cumple para certificarse"}. El certificado está por emitirse.`
      : `${tu} ${validas} ${validas === 1 ? "acción completa" : "acciones completas"} y ${propia ? "te" : "le"} ${faltan === 1 ? "falta 1" : `faltan ${faltan}`} para ${propia ? "certificarte" : "certificarse"}.`;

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

        <p className="mt-4 text-lg text-[#1D1D1B]">{mensaje}</p>
        <div className="mt-3 flex items-center gap-2" aria-label={`${validas} de ${SESIONES_PARA_CERTIFICAR} sesiones`}>
          {Array.from({ length: SESIONES_PARA_CERTIFICAR }, (_, i) => (
            <span
              key={i}
              className={`flex size-9 items-center justify-center rounded-full border-2 text-sm font-semibold ${
                i < validas ? "border-[#C8102E] bg-[#C8102E] text-white" : "border-dashed border-[#c2c2c2] text-[#5F5F5F]"
              }`}
            >
              {i < validas ? "✓" : i + 1}
            </span>
          ))}
          <span className="ml-2 text-sm text-[#5F5F5F]">{validas} de {SESIONES_PARA_CERTIFICAR} sesiones válidas en {anio}</span>
        </div>
        {certificados.length > 0 && (
          <p className="mt-3 text-sm text-[#5F5F5F]">
            Certificaciones: {certificados.map((c) => `${c.anio} (código ${c.codigo_verificacion})`).join(" · ")}
            {certificados.some((c) => c.anio < anio) && cert ? " · Cuidador/a recurrente" : ""}
          </p>
        )}
      </div>

      <div className="rounded-3xl border border-[#E6E6E6] bg-white p-5">
        <h3 className="mb-2 text-base font-semibold text-[#1D1D1B]">Acciones de formación</h3>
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
