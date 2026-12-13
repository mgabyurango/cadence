/* eslint-disable @next/next/no-img-element -- los símbolos de marca son SVG pequeños en /public/marca */
import Link from "next/link";
import { Lucero, type ExpresionLucero } from "@/components/lucero";
import { FUNDAMENTOS_POR_TEMA, PROGRAMAS, TEMAS, type Programa, type Tema } from "./temas";

/**
 * Piezas de la interfaz de Cuidadores de la Confianza (manual en docs/MARCA.md).
 * Regla: para mostrar un dato nuevo, usa una de estas piezas; no inventes cajas nuevas.
 * Referentes: Brand Estonia (cifras, gráficas con pastilla, ranking, línea de tiempo, historias),
 * Human Development Reports del PNUD (elementos con línea arriba) y Nu Colombia (panel de acción).
 */

// ───────────── Básicos ─────────────

/** Unidad de puntos. Usar en vez del emoji ⭐. */
export function Luz({ tamano = 18 }: { tamano?: number }) {
  return <img src="/marca/luz.svg" alt="" width={tamano} height={tamano} className="inline-block align-[-0.15em]" />;
}

/** Píldora de temática o programa. */
export function EtiquetaTema({ tema, programa, children }: { tema?: Tema; programa?: Programa; children?: React.ReactNode }) {
  const clase = tema ? TEMAS[tema].suave : programa ? PROGRAMAS[programa].suave : "bg-arena text-tinta";
  const texto = children ?? (tema ? TEMAS[tema].nombre : programa ? PROGRAMAS[programa].nombre : "");
  return <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ${clase}`}>{texto}</span>;
}

/** Botón o enlace principal (ladrillo) o secundario (arena). Siempre en píldora. */
export function Accion({ href, children, secundaria = false }: { href: string; children: React.ReactNode; secundaria?: boolean }) {
  return (
    <Link
      href={href}
      className={`inline-flex items-center justify-between gap-3 rounded-full px-5 py-3 font-display text-[15px] font-semibold ${
        secundaria ? "bg-arena text-tinta hover:bg-linea" : "bg-ladrillo text-white hover:bg-ladrillo-oscuro"
      }`}
    >
      <span>{children}</span>
      <span aria-hidden="true">→</span>
    </Link>
  );
}

/** Título de sección: título grande y, si hace falta, una línea que explica qué se ve. */
export function TituloSeccion({ titulo, detalle, accion }: { titulo: string; detalle?: string; accion?: { texto: string; href: string } }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="space-y-1">
        <h2 className="text-2xl font-semibold sm:text-3xl">{titulo}</h2>
        {detalle && <p className="text-tinta-suave">{detalle}</p>}
      </div>
      {accion && (
        <Link href={accion.href} className="font-bold text-ladrillo hover:underline">
          {accion.texto} →
        </Link>
      )}
    </div>
  );
}

// ───────────── Cifras ─────────────

const ESTADO = {
  cumplida: { texto: "Cumplida", clase: "bg-cerro-claro text-cerro-oscuro" },
  cerca: { texto: "Cerca", clase: "bg-lucero-claro text-[#8A5A00]" },
  "por-debajo": { texto: "Por debajo", clase: "bg-ladrillo-claro text-ladrillo-oscuro" },
} as const;

/** Fila de cifras grandes separadas por una línea vertical delgada (referente: Brand Estonia). Máximo 4. */
export function Cifras({ items }: { items: { valor: string; texto: string; estado?: keyof typeof ESTADO }[] }) {
  return (
    <div className="grid gap-y-6 [grid-template-columns:repeat(auto-fit,minmax(200px,1fr))]">
      {items.map((it) => (
        <div key={it.texto} className="flex flex-col gap-2 border-l border-linea px-5">
          <p className="font-display text-5xl leading-none font-normal">{it.valor}</p>
          <p className="text-[15px] leading-snug">{it.texto}</p>
          {it.estado && <span className={`self-start rounded-full px-2.5 py-0.5 text-xs font-bold ${ESTADO[it.estado].clase}`}>{ESTADO[it.estado].texto}</span>}
        </div>
      ))}
    </div>
  );
}

// ───────────── Gráficas con pastilla (referente: Brand Estonia) ─────────────

type Punto = { etiqueta: string; valor: number; texto?: string; destacado?: boolean };

/** Palitos verticales con el valor en una pastilla. Para comparar meses o pocas categorías (hasta 12). */
export function GraficaPastillas({ puntos, max, meta, alto = 240 }: { puntos: Punto[]; max: number; meta?: { valor: number; texto: string }; alto?: number }) {
  const y = (v: number) => Math.max(0, Math.min(1, v / max)) * alto;
  return (
    <figure className="rounded-3xl bg-white px-6 pt-7 pb-4 sm:px-8">
      <div className="relative border-b border-linea" style={{ height: alto }}>
        {meta && (
          <>
            <div className="absolute inset-x-0 border-t-2 border-dashed border-cerro" style={{ bottom: y(meta.valor) }} />
            <span className="absolute right-0 text-xs font-bold text-cerro-oscuro" style={{ bottom: y(meta.valor) + 6 }}>{meta.texto}</span>
          </>
        )}
        <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${puntos.length}, minmax(0, 1fr))` }}>
          {puntos.map((p) => (
            <div key={p.etiqueta} className="relative">
              <div className={`absolute bottom-0 left-1/2 w-0.5 ${p.destacado ? "bg-ladrillo" : "bg-tinta"}`} style={{ height: y(p.valor) }} />
              <span
                className={`absolute left-1/2 -translate-x-1/2 translate-y-1/2 rounded-[10px] px-2.5 py-1.5 font-display text-sm text-white ${p.destacado ? "bg-ladrillo font-semibold" : "bg-tinta"}`}
                style={{ bottom: y(p.valor) }}
              >
                {p.texto ?? p.valor}
              </span>
            </div>
          ))}
        </div>
      </div>
      <figcaption className="grid pt-2.5 text-center text-sm" style={{ gridTemplateColumns: `repeat(${puntos.length}, minmax(0, 1fr))` }}>
        {puntos.map((p) => (
          <span key={p.etiqueta} className={p.destacado ? "font-bold" : ""}>{p.etiqueta}</span>
        ))}
      </figcaption>
    </figure>
  );
}

/** Líneas horizontales con la pastilla al final. Para comparar entidades o temas. Cumple = aguacero, le falta = ladrillo. */
export function BarrasPastillas({ filas, max, meta, fondo = "bg-sietecueros-claro" }: { filas: (Punto & { cumple?: boolean })[]; max: number; meta?: { valor: number; texto: string }; fondo?: string }) {
  const x = (v: number) => `${Math.max(0, Math.min(1, v / max)) * 100}%`;
  return (
    <figure className={`space-y-4 rounded-3xl px-5 py-6 sm:px-8 ${fondo}`}>
      {filas.map((f) => (
        <div key={f.etiqueta} className="flex items-center gap-4 sm:gap-5">
          <span className="w-28 shrink-0 text-right text-sm sm:w-48 sm:text-base">{f.etiqueta}</span>
          <div className="relative h-10 flex-1">
            {meta && <div className="absolute -inset-y-2.5 border-l-2 border-dashed border-cerro" style={{ left: x(meta.valor) }} />}
            <div className={`absolute top-[19px] left-0 h-0.5 ${f.cumple ? "bg-aguacero-oscuro" : "bg-ladrillo"}`} style={{ width: x(f.valor) }} />
            <span
              className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-[10px] px-2.5 py-1.5 font-display text-sm text-white ${f.cumple ? "bg-aguacero-oscuro" : "bg-ladrillo"}`}
              style={{ left: x(f.valor) }}
            >
              {f.texto ?? f.valor}
            </span>
          </div>
        </div>
      ))}
      {meta && (
        <figcaption className="flex flex-wrap justify-center gap-4 pt-1 text-sm">
          <span className="flex items-center gap-1.5"><span className="size-3.5 rounded bg-aguacero-oscuro" />Cumplió</span>
          <span className="flex items-center gap-1.5"><span className="size-3.5 rounded bg-ladrillo" />Le falta</span>
          <span className="flex items-center gap-1.5"><span className="w-4 border-t-2 border-dashed border-cerro" />{meta.texto}</span>
        </figcaption>
      )}
    </figure>
  );
}

/** Ranking con número en cuadro; la fila propia va en blanco y ladrillo (referente: Brand Estonia). */
export function Ranking({ filas, columna }: { filas: { posicion: number; nombre: string; valor: string; propia?: boolean }[]; columna: string }) {
  return (
    <div className="space-y-1.5 rounded-3xl bg-aguacero-claro px-5 py-5">
      <p className="text-right text-xs font-bold tracking-wider uppercase">{columna}</p>
      <ol className="space-y-1">
        {filas.map((f) => (
          <li key={f.nombre} className={`flex items-center gap-3.5 rounded-2xl px-2.5 py-2 ${f.propia ? "bg-white" : ""}`}>
            <span className={`flex size-10 items-center justify-center rounded-xl font-display text-white ${f.propia ? "bg-ladrillo" : "bg-aguacero-oscuro"}`}>{f.posicion}</span>
            <span className={`flex-1 ${f.propia ? "font-bold" : ""}`}>{f.nombre}</span>
            <span className={`font-display text-lg ${f.propia ? "font-semibold" : ""}`}>{f.valor}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

// ───────────── Avance en los programas ─────────────

/** Pirámide de Fundamentos: 4 técnicas, 3 estratégicas, 2 socioemocionales y la estrella (evaluación integradora). */
export function LadrillosFundamentos({ aprobados, integradora, tamano = 1 }: { aprobados: Record<Tema, number>; integradora: boolean; tamano?: number }) {
  const filas: Tema[] = ["socioemocional", "estrategica", "tecnica"];
  const total = aprobados.tecnica + aprobados.estrategica + aprobados.socioemocional;
  return (
    <div className="inline-flex flex-col items-center" style={{ gap: 4 * tamano }} role="img" aria-label={`Fundamentos: ${total} de 9 cursos${integradora ? " y evaluación integradora aprobada" : ""}`}>
      <img src="/marca/luz.svg" alt="" width={34 * tamano} height={34 * tamano} className={integradora ? "" : "opacity-30 grayscale"} />
      {filas.map((t) => (
        <div key={t} className="flex" style={{ gap: 4 * tamano }}>
          {Array.from({ length: FUNDAMENTOS_POR_TEMA[t] }, (_, i) => (
            <span
              key={i}
              title={TEMAS[t].nombre}
              className={i < aprobados[t] ? "rounded-md bg-ladrillo" : "rounded-md border-2 border-dashed border-ladrillo"}
              style={{ width: 34 * tamano, height: 16 * tamano }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Planta de Cultivando: una hoja por diploma; la estrella crece con el tallo para no verse pequeña. */
export function PlantaCultivando({ diplomas, enCurso }: { diplomas: string[]; enCurso?: string }) {
  const hojas = [...diplomas.map((d) => ({ d, punteada: false })), ...(enCurso ? [{ d: enCurso, punteada: true }] : [])];
  const tallo = 40 + hojas.length * 30;
  const estrella = Math.min(96, 36 + hojas.length * 12);
  return (
    <div className="relative mx-auto" style={{ width: 220, height: tallo + estrella / 2 + 22 }} role="img" aria-label={`Cultivando: ${diplomas.length} diplomas`}>
      <img src="/marca/luz.svg" alt="" width={estrella} height={estrella} className="absolute left-1/2 -translate-x-1/2" style={{ top: 0 }} />
      <div className="absolute left-1/2 w-3 -translate-x-1/2 rounded-full bg-cerro" style={{ top: estrella * 0.7, height: tallo }} />
      {hojas.map((h, i) => {
        const izquierda = i % 2 === 0;
        const top = estrella * 0.7 + tallo - 30 * (i + 1);
        return (
          <div key={h.d} className="absolute flex items-center gap-2" style={{ top, ...(izquierda ? { right: "50%", flexDirection: "row-reverse" } : { left: "50%" }) }}>
            <span className={`h-5 w-11 ${izquierda ? "rounded-[0_100%_0_100%]" : "rounded-[100%_0_100%_0]"} ${h.punteada ? "border-2 border-dashed border-cerro" : "bg-cerro"}`} />
            <span className={`font-display text-xs ${h.punteada ? "" : "font-semibold"}`}>{h.d}</span>
          </div>
        );
      })}
      <div className="absolute bottom-0 left-1/2 h-5 w-20 -translate-x-1/2 rounded-md bg-ladrillo" />
    </div>
  );
}

/** Línea de tiempo de la trayectoria (referente: Brand Estonia). */
export function LineaTiempo({ hitos }: { hitos: { cuando: string; titulo: string; detalle?: string; estado: "hecho" | "en-curso" | "pendiente"; programa?: Programa }[] }) {
  return (
    <ol>
      {hitos.map((h, i) => {
        const punto = h.estado === "pendiente" ? "bg-linea" : h.programa === "cultivando" ? "bg-cerro" : "bg-ladrillo";
        const linea = h.estado === "hecho" ? (h.programa === "cultivando" ? "bg-cerro" : "bg-ladrillo") : "bg-linea";
        return (
          <li key={h.cuando + h.titulo} className="flex gap-3.5">
            <div className="flex w-3.5 flex-col items-center">
              <span className={`size-3.5 rounded-full ${punto}`} />
              {i < hitos.length - 1 && <span className={`w-[3px] flex-1 ${linea}`} />}
            </div>
            <div className={`flex items-start gap-2.5 pb-4 ${h.estado === "pendiente" ? "text-tinta-suave" : ""}`}>
              <span className="font-display text-2xl leading-[.9]">{h.cuando}</span>
              <div>
                <p className={`text-sm ${h.estado === "pendiente" ? "" : "font-bold"}`}>{h.titulo}</p>
                {h.detalle && <p className="text-xs text-tinta-suave">{h.detalle}</p>}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Estampilla de sesión o módulo certificado. Borde perforado; el color dice la temática. */
export function Estampilla({ tema, programa, titulo, fecha, tamano = 150 }: { tema?: Tema; programa?: Programa; titulo?: string; fecha?: string; tamano?: number }) {
  const fondo = tema ? TEMAS[tema].estampilla : programa ? PROGRAMAS[programa].estampilla : PROGRAMAS.fundamentos.estampilla;
  const simbolo = tema ? TEMAS[tema].simbolo : programa ? PROGRAMAS[programa].simbolo : PROGRAMAS.fundamentos.simbolo;
  const oscuro = tema === "socioemocional";
  const alto = tamano * 1.2;
  return (
    <div className="relative shrink-0" style={{ width: tamano, height: alto }}>
      <img src={fondo} alt="" width={tamano} height={alto} className="absolute inset-0" />
      <div className={`absolute inset-[8%] flex flex-col items-center justify-center gap-1.5 rounded-md text-center ${oscuro ? "text-tinta" : "text-white"} ${titulo ? (oscuro ? "border border-tinta/35" : "border border-white/60") : ""}`}>
        <span className="flex items-center justify-center rounded-full bg-papel" style={{ width: tamano * 0.42, height: tamano * 0.42 }}>
          <img src={simbolo} alt="" width={tamano * 0.32} height={tamano * 0.32} />
        </span>
        {titulo && <p className="px-1 font-display text-sm leading-tight font-semibold">{titulo}</p>}
        {fecha && <p className="text-[11px] uppercase">{fecha}</p>}
      </div>
    </div>
  );
}

// ───────────── Contenido ─────────────

/** Elemento con línea gruesa arriba, etiqueta corta y título, sin caja (referente: PNUD Human Development Reports). */
export function ElementoLista({ etiqueta, tema, titulo, detalle, accion }: { etiqueta: string; tema?: Tema; titulo: string; detalle?: string; accion?: { texto: string; href: string } }) {
  return (
    <div className="flex flex-col gap-2 border-t-[3px] border-tinta pt-3.5">
      <p className={`text-xs font-bold tracking-wider uppercase ${tema ? TEMAS[tema].texto : "text-tinta-suave"}`}>{etiqueta}</p>
      <p className="font-display text-xl font-semibold">{titulo}</p>
      {detalle && <p className="text-sm text-tinta-suave">{detalle}</p>}
      {accion && (
        <Link href={accion.href} className="text-sm font-bold hover:underline">
          {accion.texto} →
        </Link>
      )}
    </div>
  );
}

/** Panel de una sola acción con Lucero (referente: Nu). Para «qué hacer esta semana». */
export function PanelAccion({ titulo, accion, expresion = "motivada", children }: { titulo: string; accion?: { texto: string; href: string }; expresion?: ExpresionLucero; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col overflow-hidden rounded-3xl bg-lucero-claro">
      <div className="relative h-36 overflow-hidden bg-lucero">
        <img src="/marca/estela-ladrillo.svg" alt="" width={420} height={420} className="absolute -top-52 -left-14 -scale-y-100" />
        <Lucero expresion={expresion} tamano={116} className="absolute right-6 bottom-1" />
      </div>
      <div className="flex flex-col gap-3 px-6 py-5">
        <p className="font-display text-2xl leading-tight font-semibold">{titulo}</p>
        {children && <div className="text-[15px] leading-relaxed">{children}</div>}
        {accion && <div><Accion href={accion.href}>{accion.texto}</Accion></div>}
      </div>
    </div>
  );
}

/** Caso o historia. `destacado` es la pieza grande del bloque (uno grande + lista; referente: Brand Estonia). Sin fotos. */
export function TarjetaCaso({ tema, etiquetas = [], titulo, meta, href, destacado = false }: { tema: Tema; etiquetas?: string[]; titulo: string; meta: string; href: string; destacado?: boolean }) {
  const T = TEMAS[tema];
  if (destacado) {
    return (
      <Link href={href} className="flex min-h-[420px] flex-col overflow-hidden rounded-3xl">
        <div className={`relative min-h-48 flex-1 overflow-hidden ${T.fondo}`}>
          <img src="/marca/estela-cerro.svg" alt="" width={440} height={440} className="absolute -top-14 -right-28" />
          <span className="absolute bottom-5 left-7 flex size-28 items-center justify-center rounded-[28px] bg-papel">
            <img src={T.simbolo} alt="" width={90} height={90} />
          </span>
        </div>
        <div className={`flex flex-col gap-3 px-6 py-5 ${T.suave.split(" ")[0]}`}>
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full bg-white px-3 py-1 text-xs font-bold">{T.nombre}</span>
            {etiquetas.map((e) => <span key={e} className="rounded-full bg-white px-3 py-1 text-xs font-bold">{e}</span>)}
          </div>
          <p className="font-display text-3xl leading-tight font-semibold text-tinta">{titulo}</p>
          <div className="flex items-center justify-between text-sm text-tinta"><span>{meta}</span><span aria-hidden="true" className="flex size-11 items-center justify-center rounded-full bg-white text-xl">→</span></div>
        </div>
      </Link>
    );
  }
  return (
    <Link href={href} className="flex flex-col gap-3 rounded-3xl bg-white px-6 py-5">
      <div className="flex flex-wrap gap-2">
        <EtiquetaTema tema={tema} />
        {etiquetas.map((e) => <EtiquetaTema key={e}>{e}</EtiquetaTema>)}
      </div>
      <p className="font-display text-xl leading-snug font-semibold">{titulo}</p>
      <div className="flex items-center justify-between text-sm text-tinta-suave"><span>{meta}</span><span aria-hidden="true" className="flex size-10 items-center justify-center rounded-full bg-arena text-lg text-tinta">→</span></div>
    </Link>
  );
}
