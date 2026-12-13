import "server-only";

// Agente EHS: el modelo propone la clasificación de un curso; una persona del equipo la revisa.
// Cada ejecución queda registrada (entrada, salida, error) en academico.agente_ejecucion.
import { AI_URL } from "@/lib/ai";
import { rows } from "@/lib/db";
import { FAMILIAS } from "./datos";
import { posiblesDuplicados } from "./catalogo";

export type Propuesta = {
  familia_principal: string;
  secundarias: string[];
  justificacion: string;
  ejes_modelo: string[];
  objetivos_observables: string[];
  criterio_aprobacion: string;
  posibles_duplicados: string[];
  dudas: string[];
};

async function registrar(tarea: string, entrada: unknown, salida: unknown, error: string | null, por: string) {
  const [r] = await rows<{ id: string }>(
    `INSERT INTO academico.agente_ejecucion (tarea, entrada, salida, estado, error, modelo, por)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id::text`,
    [tarea, entrada, salida, error ? "error" : "ok", error, process.env.CLAUDE_MODEL ?? "claude-opus-5-5", por],
  );
  return r.id;
}

export async function proponerClasificacion(nombre: string, descripcion: string, por: string) {
  const existentes = await rows<{ id: string; nombre: string }>(`SELECT id, nombre FROM academico.curso WHERE estado <> 'archivado'`);
  const entrada = { nombre, descripcion, familias: FAMILIAS, cursos_existentes: existentes.map((c) => c.nombre) };
  // Duplicados por nombre: regla fija, no depende del modelo.
  const duplicadosRegla = posiblesDuplicados(nombre, existentes).slice(0, 5);
  try {
    const res = await fetch(`${AI_URL}/agente/clasificar-curso`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(entrada) });
    const j = await res.json();
    if (!res.ok) throw new Error(typeof j.detail === "string" ? j.detail : `ai-service respondió ${res.status}`);
    const id = await registrar("clasificar_curso", { nombre, descripcion }, j, null, por);
    return { ok: true as const, ejecucion: id, propuesta: j as Propuesta, duplicadosRegla };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const id = await registrar("clasificar_curso", { nombre, descripcion }, null, msg, por);
    return { ok: false as const, ejecucion: id, error: `El agente no respondió (${msg}). Puedes clasificar el curso a mano.`, duplicadosRegla };
  }
}

export async function ultimasEjecuciones(limite = 10) {
  return rows<{ id: string; tarea: string; estado: string; error: string | null; en: string; entrada: { nombre?: string } }>(
    `SELECT id::text, tarea, estado, error, en::text, entrada FROM academico.agente_ejecucion ORDER BY en DESC LIMIT $1`,
    [limite],
  );
}
