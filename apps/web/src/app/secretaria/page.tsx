import { connection } from "next/server";
import { PanelSecretaria } from "@/components/tablero/panel";
import { requerirUsuario } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { anios } from "@/lib/tablero";
import { datosTablero } from "@/lib/tablero-datos";

// Página que lee la base en cada visita: se renderiza al pedirla.
export const instant = false;

export default async function Secretaria({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await connection();
  await requerirUsuario(ROLES.secretaria);
  const sp = await searchParams;
  const lista = await anios();
  const anio = lista.includes(Number(sp.anio)) ? Number(sp.anio) : lista[0];
  const datos = await datosTablero(anio);
  // key: al cambiar de año se reinicia el estado del panel
  return <PanelSecretaria key={anio} datos={datos} anios={lista} inicial={sp} />;
}
