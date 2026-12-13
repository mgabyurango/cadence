import { connection } from "next/server";
import { EditorBoletin } from "@/components/boletin/editor";
import { requerirUsuario } from "@/lib/auth";
import { destinatariosBoletin, proximasSesiones, tablaBoletinLista, ultimoBoletin } from "@/lib/boletin";
import { correoHabilitado } from "@/lib/correo";
import { ROLES } from "@/lib/roles";

export const instant = false;

export default async function Boletin() {
  await connection();
  await requerirUsuario(ROLES.secretaria);
  const lista = await tablaBoletinLista();
  const [ultimo, proximas, grupos] = await Promise.all([
    lista ? ultimoBoletin() : null,
    proximasSesiones(),
    destinatariosBoletin(),
  ]);
  return (
    <EditorBoletin
      inicial={ultimo}
      proximas={proximas}
      entidades={grupos.length}
      correos={grupos.reduce((s, g) => s + g.correos.length, 0)}
      correoReal={correoHabilitado()}
      migracionPendiente={!lista}
    />
  );
}
