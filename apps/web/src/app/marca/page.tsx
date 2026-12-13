/* eslint-disable @next/next/no-img-element -- símbolos SVG de /public/marca */
import { EXPRESIONES_LUCERO, Lucero, type ExpresionLucero } from "@/components/lucero";
import {
  Accion,
  BarrasPastillas,
  Cifras,
  ElementoLista,
  Estampilla,
  EtiquetaTema,
  GraficaPastillas,
  LadrillosFundamentos,
  LineaTiempo,
  Luz,
  PanelAccion,
  PlantaCultivando,
  Ranking,
  TarjetaCaso,
  TituloSeccion,
} from "@/components/marca/piezas";

export const metadata = { title: "Manual de piezas · Cuidadores de la Confianza" };

const COLORES = [
  ["Lucero", "bg-lucero", "#FFC233", "La estrella, los Puntos de Confianza y todo lo que ve la ciudadanía"],
  ["Ladrillo", "bg-ladrillo", "#C4472D", "Símbolo, Fundamentos y botón principal"],
  ["Cerro", "bg-cerro", "#2E7650", "Cultivando Confianza y «cumplida»"],
  ["Aguacero", "bg-aguacero", "#2F5FA7", "Técnicas"],
  ["Curuba", "bg-curuba", "#E9687A", "Socioemocionales"],
  ["Sietecueros", "bg-sietecueros", "#7B4FA6", "Estratégicas"],
  ["Tinta", "bg-tinta", "#1E2235", "Solo texto y líneas, nunca fondos grandes"],
  ["Papel", "bg-papel border border-linea", "#FAF6EE", "Fondo de pantallas y documentos"],
] as const;

/** Manual vivo: cada pieza con un ejemplo y su regla. Datos de ejemplo. Reglas completas en docs/MARCA.md. */
export default function Marca() {
  return (
    <main className="mx-auto max-w-6xl space-y-16 px-5 py-10 sm:px-8">
      <header className="space-y-4">
        <div className="flex items-center gap-3">
          <img src="/marca/simbolo.svg" alt="" width={56} height={56} />
          <p className="font-display text-xl leading-none font-semibold">Cuidadores<br />de la Confianza</p>
        </div>
        <h1 className="text-5xl leading-none font-semibold">Manual de piezas</h1>
        <p className="max-w-2xl text-lg">
          Para mostrar un dato nuevo, escoge una de estas piezas y cámbiale el dato. No inventes cajas nuevas. Todo lo que ves aquí usa datos de ejemplo.
        </p>
      </header>

      <section className="space-y-5">
        <TituloSeccion titulo="Colores" detalle="Usa el nombre como clase: bg-lucero, text-ladrillo, bg-cerro-claro…" />
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]">
          {COLORES.map(([n, c, hex, uso]) => (
            <div key={n} className="space-y-2">
              <div className={`h-20 rounded-2xl ${c}`} />
              <p className="font-display font-semibold">{n} · {hex}</p>
              <p className="text-sm text-tinta-suave">{uso}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-5">
        <TituloSeccion titulo="Cifras" detalle="Máximo 4 por fila. Cifra grande y delgada, y debajo qué significa en una frase." />
        <Cifras items={[
          { valor: "7,8 %", texto: "de la planta certificada. La meta es 10 %.", estado: "cerca" },
          { valor: "34", texto: "personas a un paso de certificarse." },
          { valor: "4,6", texto: "nota de la ciudadanía. Distrito: 4,5.", estado: "cumplida" },
        ]} />
      </section>

      <section className="space-y-5">
        <TituloSeccion titulo="Gráfica de pastillas" detalle="Para comparar meses o pocas categorías. El valor propio o actual va en ladrillo. La meta, punteada en verde." />
        <GraficaPastillas max={12} meta={{ valor: 10, texto: "Meta 10 %" }} puntos={[
          { etiqueta: "Jul", valor: 3.1, texto: "3,1" }, { etiqueta: "Ago", valor: 4, texto: "4,0" }, { etiqueta: "Sep", valor: 4.9, texto: "4,9" },
          { etiqueta: "Oct", valor: 5.8, texto: "5,8" }, { etiqueta: "Nov", valor: 6.9, texto: "6,9" }, { etiqueta: "Dic", valor: 7.8, texto: "7,8", destacado: true },
        ]} />
        <BarrasPastillas max={14} meta={{ valor: 10, texto: "Meta 10 %" }} filas={[
          { etiqueta: "Educación", valor: 12.4, texto: "12,4", cumple: true },
          { etiqueta: "Hacienda", valor: 7.8, texto: "7,8" },
          { etiqueta: "Salud", valor: 5.2, texto: "5,2" },
        ]} />
      </section>

      <section className="grid gap-10 md:grid-cols-2">
        <div className="space-y-5">
          <TituloSeccion titulo="Ranking" detalle="La fila propia va en blanco con el número en ladrillo." />
          <Ranking columna="% certificado" filas={[
            { posicion: 1, nombre: "Educación", valor: "12,4" },
            { posicion: 2, nombre: "Movilidad", valor: "10,6" },
            { posicion: 3, nombre: "Hacienda · tu entidad", valor: "7,8", propia: true },
          ]} />
        </div>
        <div className="space-y-5">
          <TituloSeccion titulo="Qué hacer esta semana" detalle="Una sola acción, con Lucero." />
          <PanelAccion titulo="Si 9 de las 34 personas terminan esta semana, pasas la meta." accion={{ texto: "Invitar a las 34", href: "/marca" }} />
        </div>
      </section>

      <section className="grid gap-10 md:grid-cols-3">
        <div className="space-y-4">
          <TituloSeccion titulo="Fundamentos" detalle="9 ladrillos (4 técnicas, 3 estratégicas, 2 socioemocionales) y la estrella: la evaluación integradora." />
          <LadrillosFundamentos aprobados={{ tecnica: 4, estrategica: 2, socioemocional: 1 }} integradora={false} />
        </div>
        <div className="space-y-4">
          <TituloSeccion titulo="Cultivando" detalle="Una hoja por diploma. La estrella crece con el tallo." />
          <PlantaCultivando diplomas={["2027", "2028"]} enCurso="2029" />
        </div>
        <div className="space-y-4">
          <TituloSeccion titulo="Trayectoria" />
          <LineaTiempo hitos={[
            { cuando: "2026", titulo: "Fundamentos", detalle: "Diploma emitido", estado: "hecho", programa: "fundamentos" },
            { cuando: "2027", titulo: "Cultivando · 8 de 12 UA", estado: "en-curso", programa: "cultivando" },
            { cuando: "2028", titulo: "Cultivando", estado: "pendiente" },
          ]} />
        </div>
      </section>

      <section className="space-y-5">
        <TituloSeccion titulo="Estampillas, etiquetas y Puntos de Confianza" detalle="Una estampilla por curso o sesión certificada. El color dice la temática." />
        <div className="flex flex-wrap items-end gap-5">
          <Estampilla tema="tecnica" titulo="Conoce tu Distrito" fecha="14 nov 2026" />
          <Estampilla tema="socioemocional" titulo="Cuidarme para cuidar" fecha="28 nov 2026" />
          <Estampilla tema="estrategica" titulo="Cada ciudadano es diferente" fecha="5 dic 2026" />
          <Estampilla programa="cultivando" titulo="Cultivando #1" />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <EtiquetaTema tema="tecnica" /><EtiquetaTema tema="socioemocional" /><EtiquetaTema tema="estrategica" />
          <EtiquetaTema programa="fundamentos" /><EtiquetaTema programa="cultivando" />
          <span className="font-bold">+10 Puntos de Confianza <Luz /></span>
          <Accion href="/marca">Acción principal</Accion>
          <Accion href="/marca" secundaria>Secundaria</Accion>
        </div>
      </section>

      <section className="space-y-5">
        <TituloSeccion titulo="Listas sin cajas" detalle="Línea gruesa arriba, etiqueta corta y título." />
        <div className="grid gap-7 [grid-template-columns:repeat(auto-fit,minmax(240px,1fr))]">
          <ElementoLista etiqueta="Le falta · Estratégicas" tema="estrategica" titulo="Andrés Gómez" detalle="SuperCADE CAD · 7 de 9 cursos" accion={{ texto: "Invitar", href: "/marca" }} />
          <ElementoLista etiqueta="Le falta · Socioemocionales" tema="socioemocional" titulo="Luisa Fernanda Ruiz" detalle="Línea 195 · 8 de 9 cursos" accion={{ texto: "Invitar", href: "/marca" }} />
          <ElementoLista etiqueta="Le falta · Técnicas" tema="tecnica" titulo="Jorge Ramírez" detalle="Sede principal · 8 de 9 cursos" accion={{ texto: "Invitar", href: "/marca" }} />
        </div>
      </section>

      <section className="space-y-5">
        <TituloSeccion titulo="Casos e historias" detalle="Una pieza grande y una lista al lado. Sin fotos: el color y el símbolo de la temática." />
        <div className="flex flex-wrap gap-6">
          <div className="min-w-[300px] flex-[1_1_460px]">
            <TarjetaCaso destacado tema="socioemocional" etiquetas={["Atención diferencial"]} titulo="Una ciudadana sorda llega sin intérprete a la ventanilla" meta="Salud · hace 2 horas" href="/marca" />
          </div>
          <div className="flex min-w-[280px] flex-[1_1_380px] flex-col gap-4">
            <TarjetaCaso tema="tecnica" etiquetas={["Peticiones"]} titulo="Derecho de petición que se respondió fuera de plazo" meta="Hacienda · ayer" href="/marca" />
            <TarjetaCaso tema="estrategica" etiquetas={["Filas"]} titulo="La fila llegó a la calle un lunes de quincena" meta="Movilidad · hace 3 días" href="/marca" />
          </div>
        </div>
      </section>

      <section className="space-y-5">
        <TituloSeccion titulo="Lucero" detalle="Las 16 caras. Se usan con <Lucero expresion=… />." />
        <div className="grid grid-cols-4 gap-4 sm:grid-cols-8">
          {(Object.keys(EXPRESIONES_LUCERO) as ExpresionLucero[]).map((e) => (
            <div key={e} className="flex flex-col items-center gap-1 text-xs">
              <Lucero expresion={e} tamano={72} />
              {e}
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-linea pt-6 text-sm text-tinta-suave">
        Referentes de las interfaces: Brand Estonia (brand.estonia.ee y estonia.ee, de Enterprise Estonia), Human Development Reports del PNUD (hdr.undp.org) y Nu Colombia (nu.com.co). Ver docs/MARCA.md.
      </footer>
    </main>
  );
}
