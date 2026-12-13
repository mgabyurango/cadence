import { Lucero } from "@/components/lucero";
import { Cifras, GraficaPastillas, Luz, TituloSeccion } from "@/components/marca/piezas";
import { cambiarPausa, confirmarActividadCompi, guardarMeta, pedirCompi, registrarActividadCompi } from "@/app/servidor/perfil/acciones";
import { TIPOS_COMPI, type Compi, type Liga, type Racha } from "@/lib/comunidad";

const BOTON = "rounded-full bg-ladrillo px-5 py-2.5 font-display text-[15px] font-semibold text-white hover:bg-ladrillo-oscuro";
const BOTON_SEC = "rounded-full bg-arena px-5 py-2.5 font-display text-[15px] font-semibold text-tinta hover:bg-linea";
const CAMPO = "rounded-lg border border-linea bg-white px-3 py-2 text-[15px]";

const CANAL: Record<string, string> = { presencial: "presencial", telefonico: "telefónico", virtual: "virtual", territorial: "territorial", backoffice: "backoffice" };

function dias(n: number) {
  return `${n} ${n === 1 ? "día" : "días"}`;
}

// ───────────── Racha semanal ─────────────

export function RachaSemanal({ racha }: { racha: Racha }) {
  const { meta, pausada, semanas, diasSemana, historial } = racha;
  const falta = Math.max(0, meta - diasSemana);
  const mensaje = pausada
    ? "Tu racha está en pausa. Descansa tranquila: no pierdes lo que llevas."
    : falta === 0
      ? "Ya cumpliste tu meta de esta semana. ¡Así se cuida la confianza!"
      : semanas > 0
        ? `Te ${falta === 1 ? "falta 1 día" : `faltan ${falta} días`} esta semana para seguir con tu racha.`
        : `Practica ${dias(meta)} esta semana y empiezas tu racha.`;

  return (
    <section id="racha" className="scroll-mt-24 space-y-6">
      <TituloSeccion titulo="Tu racha" detalle="Semanas seguidas en que llegaste a tu meta de días. Tú eliges la meta y puedes pausarla." />
      <div className="flex flex-wrap items-center gap-4">
        <Lucero expresion={pausada ? "cafe" : falta === 0 ? "celebrando" : "motivada"} tamano={72} />
        <p className="min-w-[220px] flex-1 font-display text-xl font-semibold">{mensaje}</p>
      </div>
      <Cifras
        items={[
          { valor: String(semanas), texto: semanas === 1 ? "semana seguida cumpliendo tu meta." : "semanas seguidas cumpliendo tu meta." },
          { valor: `${diasSemana} de ${meta}`, texto: "días con práctica esta semana.", estado: diasSemana >= meta ? "cumplida" : diasSemana > 0 ? "cerca" : undefined },
        ]}
      />
      <GraficaPastillas
        alto={160}
        max={7}
        meta={{ valor: meta, texto: `Tu meta: ${dias(meta)}` }}
        puntos={historial.map((s) => ({
          etiqueta: s.actual ? "Ahora" : s.etiqueta,
          valor: s.dias,
          texto: s.pausa && s.dias < meta ? "pausa" : String(s.dias),
          destacado: s.actual,
        }))}
      />
      <div className="flex flex-wrap items-end gap-3 border-t border-linea pt-4">
        <form action={guardarMeta} className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm text-tinta-suave">
            Mi meta semanal
            <select name="meta" defaultValue={meta} className={CAMPO}>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>{dias(n)} por semana</option>
              ))}
            </select>
          </label>
          <button className={BOTON_SEC}>Guardar meta</button>
        </form>
        <form action={cambiarPausa} className="ml-auto">
          <input type="hidden" name="pausar" value={pausada ? "no" : "si"} />
          <button className={pausada ? BOTON : BOTON_SEC}>{pausada ? "Retomar mi racha" : "Pausar mi racha"}</button>
        </form>
      </div>
      <p className="text-sm text-tinta-suave">
        Pausa cuando lo necesites (vacaciones, incapacidad, licencia) sin explicar por qué. Cuenta un día si practicaste, hiciste una lección o sumaste puntos por algo que hiciste.
      </p>
    </section>
  );
}

// ───────────── Liga de la semana ─────────────

export function LigaSemana({ liga, compiNombre }: { liga: Liga; compiNombre?: string }) {
  const avance = Math.min(1, liga.activas / liga.meta);
  const cumplida = liga.activas >= liga.meta;
  const nombre = compiNombre?.split(" ")[0];
  return (
    <section id="liga" className="scroll-mt-24 space-y-5">
      <TituloSeccion
        titulo="Liga de la semana"
        detalle={`Una meta de toda la ${liga.entidad.startsWith("Secretaría") ? "Secretaría" : "entidad"}: sin puestos ni posiciones, aquí suman todos.`}
      />
      <div className="space-y-3 rounded-3xl bg-cerro-claro px-6 py-6">
        <p className="text-xs font-bold tracking-wider text-cerro-oscuro uppercase">{liga.entidad}</p>
        <p className="font-display text-4xl leading-none font-normal">
          {liga.activas} <span className="text-2xl">de {liga.meta}</span>
        </p>
        <p className="text-[15px]">personas ya practicaron esta semana. La meta es que practique 1 de cada 10 de las {liga.personas.toLocaleString("es-CO")} que atienden a la ciudadanía.</p>
        <div className="h-3 overflow-hidden rounded-full bg-white" role="progressbar" aria-valuenow={liga.activas} aria-valuemin={0} aria-valuemax={liga.meta} aria-label="Avance de la liga">
          <div className="h-full rounded-full bg-cerro" style={{ width: `${Math.round(avance * 100)}%` }} />
        </div>
        <p className="text-sm font-semibold text-cerro-oscuro">
          {cumplida ? "Meta cumplida esta semana." : `Faltan ${liga.meta - liga.activas} personas para la meta.`} La semana pasada fueron {liga.activasPasada}.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <p className="flex items-center gap-3 border-t border-linea pt-3 text-[15px]">
          <Luz /> {liga.yo ? "Tú ya sumaste esta semana." : "Tú todavía no sumas esta semana: un caso de práctica basta."}
        </p>
        {liga.compi !== null && nombre && (
          <p className="flex items-center gap-3 border-t border-linea pt-3 text-[15px]">
            <Luz /> {liga.compi ? `${nombre}, tu compi, ya sumó.` : `${nombre}, tu compi, todavía no suma. Anímale.`}
          </p>
        )}
      </div>
      {liga.simuladas > 0 && <p className="text-xs text-tinta-suave">Demo: la práctica de las demás personas de la entidad es simulada.</p>}
    </section>
  );
}

// ───────────── Compi del cuidado ─────────────

export function CompiCuidado({ compi, aviso }: { compi: Compi | null; aviso?: string }) {
  if (!compi) {
    return (
      <section id="compi" className="scroll-mt-24 space-y-5">
        <TituloSeccion titulo="Tu compi del cuidado" detalle="Alguien de tu entidad para ir juntos a las sesiones y compartir casos." />
        <div className="flex flex-wrap items-center gap-5 rounded-3xl bg-lucero-claro px-6 py-6">
          <Lucero expresion="explorando" tamano={88} />
          <div className="min-w-[220px] flex-1 space-y-3">
            <p className="font-display text-xl font-semibold">Todavía no tienes compi</p>
            <p className="text-[15px]">
              Te busco a alguien de tu entidad, mejor si atiende por el mismo canal. Cuando hagan algo juntos y ambos lo confirmen, cada uno gana 25 Puntos de Confianza (una vez por semana).
            </p>
            {aviso === "nadie" && <p className="text-sm font-semibold text-ladrillo-oscuro">Por ahora no encontré a nadie libre en tu entidad. Inténtalo más adelante.</p>}
            <form action={pedirCompi}>
              <button className={BOTON}>Buscar mi compi</button>
            </form>
          </div>
        </div>
      </section>
    );
  }

  const nombre = compi.nombre.split(" ")[0];
  return (
    <section id="compi" className="scroll-mt-24 space-y-5">
      <TituloSeccion titulo="Tu compi del cuidado" detalle="Cuando ambos confirman una actividad, cada uno gana 25 Puntos de Confianza (una vez por semana)." />
      <div className="flex flex-wrap items-center gap-5">
        <Lucero expresion={compi.confirmadaEstaSemana ? "enamorada" : "feliz"} tamano={72} />
        <div className="min-w-[220px] flex-1">
          <p className="font-display text-2xl font-semibold">{compi.nombre}</p>
          <p className="text-sm text-tinta-suave">
            {compi.canal ? `Atiende por canal ${CANAL[compi.canal] ?? compi.canal} · ` : ""}compis desde el {compi.desde}
          </p>
        </div>
      </div>

      {aviso === "puntos" && (
        <p className="flex items-center gap-2 rounded-2xl bg-cerro-claro px-4 py-3 text-[15px] font-semibold">
          <Luz /> Confirmado por los dos: +25 Puntos de Confianza para cada uno.
        </p>
      )}

      {compi.actividades.length > 0 && (
        <ul className="space-y-4">
          {compi.actividades.map((a) => {
            const ambos = a.yoConfirme && a.compiConfirmo;
            const etiqueta = ambos ? "Confirmada por los dos" : a.yoConfirme ? `Falta que ${nombre} confirme` : "Falta que confirmes";
            return (
              <li key={a.id} className="flex flex-wrap items-center gap-3 border-t border-linea pt-3">
                <div className="min-w-[200px] flex-1">
                  <p className={`text-xs font-bold tracking-wider uppercase ${ambos ? "text-cerro-oscuro" : "text-tinta-suave"}`}>{etiqueta}</p>
                  <p className="font-display text-lg font-semibold">{TIPOS_COMPI[a.tipo]}</p>
                  <p className="text-sm text-tinta-suave">
                    {a.fecha}
                    {a.nota ? ` · ${a.nota}` : ""}
                    {!a.propusoYo ? ` · la registró ${nombre}` : ""}
                  </p>
                </div>
                {!a.yoConfirme && (
                  <form action={confirmarActividadCompi}>
                    <input type="hidden" name="actividad" value={a.id} />
                    <button className={BOTON}>Confirmar</button>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <form action={registrarActividadCompi} className="flex flex-wrap items-end gap-3 border-t-[3px] border-tinta pt-4">
        <label className="flex flex-col gap-1 text-sm text-tinta-suave">
          ¿Qué hicieron juntos?
          <select name="tipo" className={CAMPO} defaultValue="almuerzo_de_casos">
            {Object.entries(TIPOS_COMPI).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </label>
        <label className="flex min-w-[200px] flex-1 flex-col gap-1 text-sm text-tinta-suave">
          Nota (opcional)
          <input name="nota" maxLength={140} placeholder="Ej.: repasamos el caso del radicado" className={CAMPO} />
        </label>
        <button className={BOTON_SEC}>Registrar</button>
      </form>
      <p className="text-sm text-tinta-suave">Queda pendiente hasta que {nombre} la confirme.</p>
    </section>
  );
}
