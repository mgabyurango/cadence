import Link from "next/link";
import { connection } from "next/server";
import { FiltrosTablero } from "@/components/filtros-tablero";
import { ListaPersonas, NOMBRE_ESTADO } from "@/components/lista-personas";
import { BuscarPersona, FiltroEstado } from "@/components/filtros-personas";
import { EtiquetaSimulado, fmt } from "@/components/tablero-ui";
import { requerirUsuario } from "@/lib/auth";
import { rows } from "@/lib/db";
import { ROLES } from "@/lib/roles";
import { anios, type Estado, personas, resumen, sectores } from "@/lib/tablero";

export const instant = false;

export default async function Personas({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await connection();
  await requerirUsuario(ROLES.secretaria);
  const sp = await searchParams;
  const listaAnios = await anios();
  const anio = Number(sp.anio) || listaAnios[0];
  const estado = (sp.estado && sp.estado in NOMBRE_ESTADO ? sp.estado : null) as Estado | null;
  const entidadId = Number(sp.entidad) || null;
  const f = { anio, sector: sp.sector || null, entidadId };
  const q = sp.q?.trim() || null;

  const [lista, r, listaSectores, entidad] = await Promise.all([
    personas(f, estado, q),
    resumen(f),
    sectores(),
    entidadId ? rows<{ nombre: string }>(`SELECT nombre FROM core.entidad WHERE id = $1`, [entidadId]) : Promise.resolve([]),
  ]);
  const conteos: Record<Estado, number> = {
    a_un_paso: r.a_un_paso,
    listos: r.listos_sin_emitir,
    certificados: r.certificados,
    una: r.una,
    sin_iniciar: r.planta - r.entrenados,
  };

  return (
    <main className="min-h-screen bg-[#FAF6EE] text-[#1E2235]">
      <div className="mx-auto max-w-7xl px-6 py-8">
        <Link href={`/secretaria?anio=${anio}${f.sector ? `&sector=${encodeURIComponent(f.sector)}` : ""}`} className="text-sm text-[#55586B] hover:text-[#1E2235]">← Tablero</Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-semibold">Seguimiento a personas{entidad[0] ? ` · ${entidad[0].nombre}` : ""}</h1>
          {r.simulado && <EtiquetaSimulado />}
        </div>
        <p className="text-sm text-[#55586B]">Quién va en qué punto de su ruta hacia la certificación de {anio}. Haz clic en un nombre para ver su trayectoria.</p>

        <FiltrosTablero anios={listaAnios} sectores={listaSectores} anio={anio} sector={f.sector} extra={<BuscarPersona q={q ?? ""} />} />
        <FiltroEstado estado={estado} conteos={conteos} />

        <section className="mt-4 rounded-3xl border border-[#E6E6E6] bg-white p-5">
          <p className="mb-2 text-sm text-[#55586B]">
            {estado ? NOMBRE_ESTADO[estado] : "Todas las personas"} · {fmt(estado ? conteos[estado] : r.planta)} en total
            {entidadId && <> · <Link className="text-[#C4472D]" href={`/secretaria/personas?anio=${anio}${estado ? `&estado=${estado}` : ""}`}>quitar filtro de entidad</Link></>}
          </p>
          <ListaPersonas personas={lista} anio={anio} />
        </section>
      </div>
    </main>
  );
}
