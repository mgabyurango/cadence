/* eslint-disable @next/next/no-img-element -- estela SVG de /public/marca */
import Link from "next/link";
import { requerirUsuario } from "@/lib/auth";
import { contarCasosPendientes } from "@/lib/casos";
import { rows } from "@/lib/db";
import { numero } from "@/lib/formato";
import { academicoInstalado } from "@/lib/academico/instalado";
import { fundamentosDe, progresoRuta } from "@/lib/academico/servidor";
import { NOMBRE_ROL, ROLES, SECCIONES, type Rol } from "@/lib/roles";
import { Lucero } from "@/components/lucero";
import { Inscribete } from "@/components/inscribete";
import { ComunidadWhatsapp } from "@/components/whatsapp";
import { ofertaCursos } from "@/lib/cursos";
import { Accion, Cifras, ElementoLista, LadrillosFundamentos, Luz } from "@/components/marca/piezas";
import { compi as compiDe, liga as ligaDe, racha as rachaDe } from "@/lib/comunidad";
import type { Tema } from "@/components/marca/temas";

export const instant = false;

const TODOS = Object.keys(NOMBRE_ROL) as Rol[];

/** Próximo paso de formación de un funcionario: Fundamentos → diagnóstico → ruta Cultivando. */
async function proximoPaso(personaId: string) {
  if (!(await academicoInstalado())) return null;
  const f = await fundamentosDe(personaId);
  if (!f.completo) {
    const ok = new Set(f.aprobados);
    const conteo = { tecnica: 0, estrategica: 0, socioemocional: 0 } as Record<Tema, number>;
    for (const c of f.cursos) if (ok.has(c.id) && c.categoria in conteo) conteo[c.categoria as Tema]++;
    const hechos = f.cursos.filter((c) => ok.has(c.id)).length;
    return { tipo: "fundamentos" as const, conteo, hechos, total: f.cursos.length, integradora: f.integradora !== null && f.integradora >= 0.8 };
  }
  const p = await progresoRuta(personaId);
  if (!p) return { tipo: "diagnostico" as const };
  return { tipo: "ruta" as const, ua: p.ua, meta: p.ruta.snapshot.meta, certificable: p.certificable };
}

async function resumenComunidad(personaId: string, entidadId: number | null) {
  const [racha, compi] = await Promise.all([rachaDe(personaId), compiDe(personaId)]);
  return { racha, compi, liga: await ligaDe(personaId, entidadId, compi?.id ?? null) };
}

export default async function Home({ searchParams }: { searchParams: Promise<{ sin_acceso?: string }> }) {
  const u = await requerirUsuario(TODOS);
  const { sin_acceso } = await searchParams;
  const esFuncionario = ROLES.funcionario.includes(u.rol);
  const [pendientes, paso, luces, oferta] = await Promise.all([
    ROLES.secretaria.includes(u.rol) ? contarCasosPendientes() : Promise.resolve(0),
    esFuncionario ? proximoPaso(u.id) : Promise.resolve(null),
    esFuncionario
      ? rows<{ luces: number }>(`SELECT coalesce(sum(luces), 0)::int AS luces FROM core.evento_luces WHERE persona_id = $1`, [u.id]).then((r) => r[0]?.luces ?? 0)
      : Promise.resolve(0),
    esFuncionario ? ofertaCursos(u.id, 3) : Promise.resolve([]),
  ]);
  const comunidad = esFuncionario ? await resumenComunidad(u.id, u.entidadId) : null;
  const secciones = SECCIONES.filter((s) => s.roles.includes(u.rol));
  const hoy = new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Bogota" }).format(new Date());

  return (
    <main className="mx-auto max-w-5xl space-y-12 px-5 py-6 sm:px-8 sm:py-10">
      {/* Bienvenida (referente: Nu): bloque grande y, encima, un panel con una sola acción */}
      <section className="relative">
        <div className="relative min-h-64 overflow-hidden rounded-[28px] bg-lucero-claro px-6 pt-6 pb-24 sm:min-h-72 sm:px-10 sm:pt-10">
          <img src="/marca/estela-ladrillo.svg" alt="" width={420} height={420} className="absolute -top-48 -right-32 -scale-y-100 sm:-right-10" />
          <Lucero expresion="feliz" tamano={120} prioridad className="absolute top-8 right-6 sm:right-16" />
          <p className="relative text-sm text-tinta-suave first-letter:uppercase">{hoy}</p>
          <h1 className="relative mt-1 max-w-[60%] text-4xl leading-none font-semibold sm:text-6xl">Hola, {u.nombre.split(" ")[0]}</h1>
          <p className="relative mt-2 text-tinta-suave">{NOMBRE_ROL[u.rol]}{u.entidad && ` · ${u.entidad}`}</p>
        </div>

        {paso && (
          <div className="relative mx-3 -mt-16 flex flex-wrap items-center gap-5 rounded-3xl bg-white p-5 sm:mx-10 sm:p-6">
            {paso.tipo === "fundamentos" && (
              <>
                <LadrillosFundamentos aprobados={paso.conteo} integradora={paso.integradora} tamano={0.7} />
                <div className="min-w-[200px] flex-1 space-y-1">
                  <p className="font-display text-xl font-semibold">
                    {paso.hechos < paso.total
                      ? `Te ${paso.total - paso.hechos === 1 ? "falta 1 curso" : `faltan ${paso.total - paso.hechos} cursos`} de Fundamentos`
                      : "Te falta la evaluación integradora"}
                  </p>
                  <p className="text-sm text-tinta-suave">{paso.hechos} de {paso.total} cursos · con todos y la evaluación recibes tu diploma</p>
                </div>
                <Accion href="/servidor/diagnostico">Seguir</Accion>
              </>
            )}
            {paso.tipo === "diagnostico" && (
              <>
                <Lucero expresion="estudiando" tamano={64} />
                <div className="min-w-[200px] flex-1 space-y-1">
                  <p className="font-display text-xl font-semibold">Ya tienes Fundamentos. Ahora, tu diagnóstico</p>
                  <p className="text-sm text-tinta-suave">50 preguntas para armar tu ruta Cultivando Confianza. Puedes pausar y seguir después.</p>
                </div>
                <Accion href="/servidor/diagnostico">Empezar</Accion>
              </>
            )}
            {paso.tipo === "ruta" && (
              <>
                <div className="min-w-[200px] flex-1 space-y-2">
                  <p className="font-display text-xl font-semibold">
                    {paso.certificable ? "Ya puedes recibir tu diploma Cultivando" : `Llevas ${paso.ua} de ${paso.meta} UA en tu ruta`}
                  </p>
                  <div className="flex gap-1" aria-hidden="true">
                    {Array.from({ length: paso.meta }, (_, i) => (
                      <span key={i} className={`h-3 flex-1 rounded-[100%_0_100%_0] ${i < paso.ua ? "bg-cerro" : "border-2 border-dashed border-cerro"}`} />
                    ))}
                  </div>
                </div>
                <Accion href="/servidor/ruta">{paso.certificable ? "Recibir diploma" : "Ver mi ruta"}</Accion>
              </>
            )}
          </div>
        )}
      </section>

      {comunidad && (
        <section className="grid gap-6 sm:grid-cols-3" aria-label="Tu racha, la liga y tu compi">
          <ElementoLista
            etiqueta="Tu racha"
            titulo={comunidad.racha.pausada ? "En pausa" : `${comunidad.racha.semanas} ${comunidad.racha.semanas === 1 ? "semana" : "semanas"} seguidas`}
            detalle={`${comunidad.racha.diasSemana} de ${comunidad.racha.meta} días esta semana`}
            accion={{ texto: "Ver mi racha", href: "/servidor/perfil#racha" }}
          />
          {comunidad.liga && (
            <ElementoLista
              etiqueta="Liga de la semana"
              titulo={`${comunidad.liga.activas} de ${comunidad.liga.meta} personas`}
              detalle={comunidad.liga.yo ? "Tú ya sumaste esta semana" : "Un caso de práctica y sumas"}
              accion={{ texto: "Ver la liga", href: "/servidor/perfil#liga" }}
            />
          )}
          <ElementoLista
            etiqueta="Tu compi del cuidado"
            titulo={comunidad.compi ? comunidad.compi.nombre : "Todavía no tienes"}
            detalle={
              comunidad.compi
                ? comunidad.compi.actividades.some((a) => !a.yoConfirme)
                  ? "Tienes una actividad por confirmar"
                  : "Hagan algo juntos esta semana"
                : "Te busco a alguien de tu entidad"
            }
            accion={{ texto: comunidad.compi ? "Ver mi compi" : "Buscar mi compi", href: "/servidor/perfil#compi" }}
          />
        </section>
      )}

      {esFuncionario && <Inscribete sesiones={oferta} />}
      {esFuncionario && <ComunidadWhatsapp url={process.env.WHATSAPP_COMUNIDAD_URL} />}

      {sin_acceso && (
        <p className="flex items-center gap-3 text-[15px]">
          <Lucero expresion="confundida" tamano={48} /> Esa sección no está disponible para tu perfil.
        </p>
      )}

      {pendientes > 0 && (
        <Link href="/secretaria/casos" className="flex items-center gap-4 rounded-3xl bg-lucero-claro px-6 py-4">
          <Lucero expresion="emocionada" tamano={56} />
          <span className="flex-1 text-[17px]">
            Hay <b>{pendientes}</b> {pendientes === 1 ? "caso nuevo" : "casos nuevos"} de funcionarios esperando revisión
          </span>
          <span aria-hidden="true" className="flex size-11 items-center justify-center rounded-full bg-white text-xl">→</span>
        </Link>
      )}

      {esFuncionario && (
        <Cifras
          items={[
            { valor: numero(luces), texto: "Puntos de Confianza ganados practicando, compartiendo casos y formándote." },
            ...(paso?.tipo === "fundamentos" ? [{ valor: `${paso.hechos} / ${paso.total}`, texto: "cursos de Fundamentos aprobados." }] : []),
            ...(paso?.tipo === "ruta" ? [{ valor: `${paso.ua} / ${paso.meta}`, texto: "unidades de aprendizaje en tu ruta Cultivando." }] : []),
          ]}
        />
      )}

      {/* Secciones: elementos con línea arriba, sin cajas (referente: PNUD) */}
      <section className="grid gap-x-8 gap-y-8 [grid-template-columns:repeat(auto-fit,minmax(240px,1fr))]">
        {secciones.map((v) => (
          <Link key={v.href} href={v.href} className="group flex flex-col gap-2 border-t-[3px] border-tinta pt-3.5">
            <p className="font-display text-xl font-semibold group-hover:text-ladrillo">{v.titulo}</p>
            <p className="text-[15px] text-tinta-suave">{v.desc}</p>
            <span className="text-sm font-bold">Entrar →</span>
          </Link>
        ))}
      </section>

      {esFuncionario && (
        <p className="flex items-center gap-2 text-sm text-tinta-suave">
          <Luz /> Los Puntos de Confianza no dependen de la nota que te ponga la ciudadanía.
        </p>
      )}
    </main>
  );
}
