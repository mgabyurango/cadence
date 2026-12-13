import { rows } from "@/lib/db";

/** Una sesión abierta a inscripción, con si la persona ya está inscrita. */
export type SesionAbierta = {
  id: number;
  curso: string;
  tematica: string;
  ciclo: number | null;
  modalidad: string;
  inicio: string;
  duracion_min: number | null;
  anfitriona: string | null;
  cupo: number | null;
  inscritos: number;
  inscripcion_url: string | null;
  inscrita: boolean;
};

/** Oferta activa: sesiones que todavía no empiezan, de la más próxima a la más lejana. */
export async function ofertaCursos(personaId: string, limite = 50): Promise<SesionAbierta[]> {
  return rows<SesionAbierta>(
    `SELECT s.id, c.nombre AS curso, c.tematica, c.ciclo, s.modalidad, s.inicio::text AS inicio, s.duracion_min,
            e.nombre AS anfitriona, s.cupo,
            (SELECT count(*) FROM core.inscripcion i WHERE i.sesion_id = s.id)::int AS inscritos,
            s.inscripcion_url,
            EXISTS (SELECT 1 FROM core.inscripcion i WHERE i.sesion_id = s.id AND i.persona_id = $1) AS inscrita
     FROM core.sesion s JOIN core.curso c ON c.id = s.curso_id LEFT JOIN core.entidad e ON e.id = s.entidad_anfitriona_id
     WHERE s.inicio > now()
     ORDER BY s.inicio
     LIMIT $2::int`,
    [personaId, limite],
  );
}

/** Los enlaces de la simulación (bookings.demo.confia) no llevan a ningún lado: en pantalla se marcan. */
export const enlaceSimulado = (url: string | null) => !!url && url.includes(".demo.confia");
