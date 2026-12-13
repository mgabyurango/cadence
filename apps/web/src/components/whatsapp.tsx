/** Logo de WhatsApp: es la marca del canal (como el de Microsoft en el login), no un ícono decorativo. */
export function IconoWhatsapp({ tamano = 20 }: { tamano?: number }) {
  return (
    <svg width={tamano} height={tamano} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <path
        fill="#25D366"
        d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Z"
      />
      <path
        fill="#fff"
        d="M17.3 14.4c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.1l-.9 1.1c-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.4.1-.6l.4-.5.3-.5c.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.1 4.9 4.3 2.4 1 2.9.8 3.4.7.5-.1 1.7-.7 1.9-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.3Z"
      />
    </svg>
  );
}

/** Abre WhatsApp con el texto listo; la persona elige el grupo o la comunidad a la que lo manda. */
export function EnviarWhatsapp({ texto, children = "Enviar a la comunidad" }: { texto: string; children?: React.ReactNode }) {
  return (
    <a
      href={`https://wa.me/?text=${encodeURIComponent(texto)}`}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-2 rounded-full bg-arena px-5 py-2.5 font-display text-sm font-semibold text-tinta hover:bg-linea"
    >
      <IconoWhatsapp />
      {children}
    </a>
  );
}

/** Invitación a la comunidad de WhatsApp de Cuidadores de la Confianza (enlace en WHATSAPP_COMUNIDAD_URL). */
export function ComunidadWhatsapp({ url }: { url?: string }) {
  return (
    <section aria-labelledby="comunidad" className="flex flex-wrap items-center gap-5 rounded-3xl bg-cerro-claro px-6 py-6 sm:px-8">
      <span className="flex size-16 items-center justify-center rounded-2xl bg-white">
        <IconoWhatsapp tamano={40} />
      </span>
      <div className="min-w-[220px] flex-1 space-y-1">
        <h2 id="comunidad" className="text-2xl font-semibold">Únete a la comunidad en WhatsApp</h2>
        <p className="text-[15px]">
          Ahí llegan el boletín, las sesiones nuevas y los casos de la semana. Entras con el enlace, sin que nadie vea tu número en los anuncios.
        </p>
      </div>
      {url ? (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-full bg-cerro px-5 py-3 font-display text-[15px] font-semibold text-white hover:bg-cerro-oscuro"
        >
          <IconoWhatsapp /> Entrar a la comunidad
        </a>
      ) : (
        <p className="text-sm text-tinta-suave">El enlace de la comunidad lo comparte tu enlace de entidad.</p>
      )}
    </section>
  );
}
