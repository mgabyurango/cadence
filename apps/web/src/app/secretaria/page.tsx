import { connection } from "next/server";
import { PanelSecretaria } from "@/components/tablero/panel";
import { requerirUsuario } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { anios, metasReto, pilotoVsControl, tendenciaMetas } from "@/lib/tablero";
import { datosTablero } from "@/lib/tablero-datos";

// Página que lee la base en cada visita: se renderiza al pedirla.
export const instant = false;

export default async function Secretaria({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await connection();
  await requerirUsuario(ROLES.secretaria);
  const sp = await searchParams;
  const lista = await anios();
  const anio = lista.includes(Number(sp.anio)) ? Number(sp.anio) : lista[0];
  const [datos, metas, pc, tendencias] = await Promise.all([datosTablero(anio), metasReto(anio), pilotoVsControl(anio), tendenciaMetas(anio)]);
  // key: al cambiar de año se reinicia el estado del panel
  return <PanelSecretaria key={anio} datos={datos} metas={metas} pilotoControl={pc} tendencias={tendencias} anios={lista} inicial={sp} />;
}
