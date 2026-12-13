# Confía — Cuidadores de la Confianza, todos los días

> Propuesta para el reto **Cuidadores de la Confianza** (GovTech Hackathon 2026, track Empleabilidad, Secretaría General de la Alcaldía Mayor de Bogotá).
>
> **Pregunta del reto:** ¿Cómo podríamos acompañar y fortalecer en el día a día las habilidades técnicas, socioemocionales y estratégicas que los servidores públicos necesitan para crecer profesionalmente y brindar un mejor servicio a la ciudadanía?

## La idea en una frase

**Confía** es la plataforma que acompaña a cada Cuidador de la Confianza antes, durante y después de sus sesiones. Le arma una ruta según su diagnóstico y lo pone a practicar con casos reales del Distrito, al estilo Duolingo. Lo acompañan su *compicuidador* y **Lucero**, la estrella mascota. Con eso la Secretaría General puede medir si la atención a la ciudadanía cambia de verdad, y el programa ya no depende de que las 6 personas del equipo estén presentes.

## Documentos

| Documento | Qué contiene |
|---|---|
| [README.md](README.md) | Este resumen: marca, journey, componentes y su relación con los criterios del jurado |
| [MARCA.md](MARCA.md) | Marca Cuidadores de la Confianza: brand book, Lucero, piezas de interfaz (manual vivo en `/marca`) y créditos a los referentes (Brand Estonia, PNUD, Nu) |
| [ARQUITECTURA.md](ARQUITECTURA.md) | Arquitectura técnica, servicios, integraciones (M365, WhatsApp, Moodle, Power BI, Croma), IA, seguridad y despliegue |
| [DATOS.md](DATOS.md) | Fuentes de datos reales (con lo que encontramos en ellas), modelo de base de datos en PostgreSQL, cargas y vistas por usuario |
| [METRICAS.md](METRICAS.md) | Los cuatro indicadores del reto, cómo se calculan (SQL) y el diseño de evaluación antes/después y con/sin certificado |
| [DEMO.md](DEMO.md) | Qué construimos en las 36 horas del hackathon y guion del video de 90 segundos |

## Marca

| Elemento | Propuesta | Alternativas |
|---|---|---|
| Plataforma | **Confía** | Cuida, Pacto, Ruta Confianza |
| Mascota | **Lucero**, una estrella caricaturesca basada en la estrella de la marca Bogotá. Un *lucero* es la estrella más brillante del cielo | Estrellita, Brillo |
| Módulo de práctica (tipo Duolingo) | **Liga Confía** | Casos Confía, Entreno diario |
| Compañero de programa | **Compicuidador** | Pal, Dupla |
| Moneda de puntos | **Luces** | Estrellas, Confianzas |

Nota legal: la estrella y los colores de la marca Bogotá son de la Alcaldía. Para el hackathon basta con un dibujo original inspirado en ella. Si el proyecto se adopta, la Oficina de Comunicaciones aprueba la versión final.

## El journey del servidor

```mermaid
flowchart LR
  subgraph PRE["BASE · Fundamentos de la Confianza"]
    A1["9 cursos comunes:<br/>7 digitales + 2 talleres presenciales"] --> A2["Evaluación integradora<br/>+ diploma Fundamentos"]
    A2 --> A3["Diagnóstico de 50 preguntas<br/>(sin límite de tiempo)"]
    A3 --> A4["Ruta Cultivando Confianza<br/>de 12 UA con alternativas"]
  end
  subgraph DUR["DURANTE · Sesiones"]
    B1["Inscripción en Confía<br/>(reemplaza Bookings)"] --> B2["Cursos de la ruta /<br/>Miércoles de Confianza"]
    B2 --> B3["Take-home flyer:<br/>diario + QR de feedback"]
    B3 --> B4["Diploma Cultivando<br/>Confianza (12 UA)"]
  end
  subgraph POST["POST · Día a día"]
    C1["Liga Confía:<br/>casos de su entidad"]
    C2["Lucero chatbot:<br/>convierte su caso en lección"]
    C3["QR propio:<br/>la ciudadanía lo califica"]
    C4["Flashcards +<br/>pausas de Lucero"]
    C5["Newsletter semanal<br/>generado con IA"]
  end
  PRE --> DUR --> POST
  POST -. "nuevo diagnóstico<br/>cada ciclo" .-> PRE
```

### BASE: Fundamentos, diagnóstico y ruta

Reemplaza la regla actual de "3 sesiones = certificado" (Plan Anual 2026). Detalle, reglas y pruebas en [academico/README.md](academico/README.md).

1. **Fundamentos de la Confianza**: 9 cursos iguales para todas las personas. *Conoce tu Distrito* va primero; los dos talleres socioemocionales son presenciales (90 min); los digitales se aprueban con 80 %. Con la evaluación integradora se emite el diploma Fundamentos.
2. **Diagnóstico de 50 preguntas**, sin límite de tiempo (se puede pausar): contexto de trabajo, 19 situaciones (una por familia de habilidades), 19 frases de autorreflexión, intereses y modalidades, y 5 de motivación. No es una prueba psicológica ni de desempeño; sus resultados son privados.
3. **Puntaje por familia** con reglas fijas, sin IA: situación (50 %), autorreflexión (25 %) y calificación ciudadana del QR (25 %, solo con 5 o más calificaciones en 90 días). La prioridad suma la brecha, la pertinencia para su rol y sus intereses.
4. **Ruta Cultivando Confianza**: objetivos en las familias prioritarias, con cursos alternativos, hasta sumar 12 Unidades de Aprendizaje (UA). Si la motivación sale baja, la ruta incluye experiencias inspiradoras (Voces Expertas, Historias que Inspiran).
5. Al terminar, recibe el **enlace a la comunidad de WhatsApp** y se le asigna un **compicuidador** de su misma entidad o punto de atención.

### DURANTE: sesiones

- **Inscripción dentro de Confía**, en un clic y con el calendario de sesiones. Hoy se hace por Microsoft Bookings. Al pasarla a Confía tenemos trazabilidad por persona. Bookings puede seguir funcionando como canal de entrada mientras tanto (ver ARQUITECTURA §Integraciones).
- **Asistencia automática**: el informe de asistencia de Teams (Miércoles de Servicio), el QR de asistencia en sesiones presenciales y la finalización de módulos en Moodle (Aula del Saber).
- **Take-home flyer** al final de cada sesión. Es una pieza bonita, coleccionable como el recetario por entregas de los periódicos. Lleva lo esencial de la sesión, una sección de **diario** ("¿qué aprendí?, ¿con qué ciudadano lo voy a usar esta semana?") y por detrás un **QR para calificar la sesión**. El formulario de ese QR pide feedback específico ("¿qué parte vas a aplicar?, ¿qué le quitarías?").
- **Compicuidador**: hacen las sesiones juntos y comparten casos. Ganan Luces cuando ambos confirman una actividad juntos, como una sesión o un "almuerzo de casos" (ver reglas en DATOS §Gamificación).
- **Graduación**: al completar los objetivos de su ruta y 12 UA recibe el **diploma Cultivando Confianza** numerado (verificable con código), la **escarapela digital** y un **pin físico**. Después hace un nuevo diagnóstico y empieza otra ruta.

### POST: el día a día (donde está la innovación)

| Componente | Qué hace | Quién lo ve |
|---|---|---|
| **Liga Confía** | Práctica diaria de 3 a 5 minutos con casos reales de su entidad y su canal. Cada caso es un escenario con opciones, una explicación anclada al Manual y puntos. Hay ligas semanales por entidad y entre entidades. | Servidor |
| **Lucero chatbot** | El servidor cuenta un caso difícil que vivió. Lucero hace preguntas de seguimiento (canal, población, qué pasó, qué hizo, qué salió bien o mal), lo anonimiza y lo convierte en un caso de práctica. El equipo central o el enlace de la entidad lo aprueba en un clic. Si se publica, el autor gana Luces y reconocimiento en el newsletter. | Servidor → equipo / enlace |
| **QR del servidor** | Tarjeta o escarapela con un QR propio. La ciudadanía califica en 20 segundos (estrellas + texto o **nota de voz**, que la IA transcribe y resume). | Servidor (privado), entidad (agregado) |
| **Feedback continuo** | Lucero le devuelve al servidor patrones de sus calificaciones (y en fase 2, de sus llamadas): reconoce lo que hace bien y le hace seguimiento a lo que le recomendó ("la semana pasada te sugerí confirmar la petición antes de responder, y 3 ciudadanos destacaron tu claridad"). | Servidor |
| **Flashcards** | Mazo físico (se entrega con el certificado) y digital con repaso espaciado: herramientas socioemocionales, protocolos y casos. | Servidor |
| **Pausas de Lucero** | Extensión de navegador (Edge y Chrome) y mensajes de Teams o WhatsApp para quienes trabajan en escritorio, como el call center o el back office: grounding, respiración, pausa activa y el recordatorio "no tienes que saberlo todo: está bien decir *deme un minuto, consulto para darle una mejor respuesta*". | Servidor |
| **Newsletter semanal** | Se genera con IA a partir del dashboard ("esta semana se publicaron 12 casos; felicitamos a X de la Secretaría de Hábitat"). El equipo lo aprueba en un clic y sale por el canal de WhatsApp y por correo. | Comunidad |
| **Dashboard** | Una sola base de datos con tres vistas: servidor, entidad y Secretaría General (equipo central). | Según el rol |

## Cómo responde a cada criterio del jurado

| Criterio | Peso | Qué muestra Confía |
|---|---|---|
| Impacto público | 30 % | Los cuatro indicadores se calculan solos desde la base de datos (METRICAS.md). Agregamos lo que hoy no existe: **la calificación ciudadana por servidor**. Las encuestas actuales llegan solo hasta el nivel de entidad, punto y trámite, y verificamos que no tienen identificador del servidor (DATOS §Hallazgos). |
| Solución técnica | 25 % | Usa las encuestas reales de satisfacción (presencial, telefónico y virtual), el Plan Anual 2026, los diagnósticos 2025 y 2026, el Manual v3 y SIGEP vía Croma. Stack: React + TypeScript, Node.js / Python, PostgreSQL, Docker / AKS, Entra ID y Power BI. |
| Innovación | 20 % | Casos creados por los propios servidores con ayuda de Lucero, práctica diaria tipo liga, QR ciudadano por servidor con voz, compicuidador y pausas en el navegador. Todo funciona **sin el equipo central presente**. |
| Viabilidad | 15 % | Microsesiones de 3 a 5 minutos (no afecta la atención). La historia queda en la persona, así que si rota de entidad no la pierde. Cada entidad gestiona sus sesiones, sus casos y sus metas. Funciona sobre Azure y M365 y cumple la Ley 1581 por diseño. |
| Pitch | 10 % | Guion: "un día de Daniela en el SuperCADE Américas" + "lo que ve la Secretaría el lunes" (DEMO.md). |

## Decisiones abiertas (para confirmar con el equipo de la Secretaría)

1. **¿La entidad ve la calificación ciudadana de cada servidor con su nombre?** Recomendamos que la entidad vea **promedios por punto o equipo con mínimo 5 respuestas**, y el detalle individual solo si el servidor lo comparte. Así evitamos que la herramienta se perciba como vigilancia (riesgo psicosocial, MIPG y SST) y cumplimos el principio de finalidad de la Ley 1581.
2. **¿WhatsApp o Teams como canal principal?** WhatsApp llega a quienes están en territorio y a contratistas sin cuenta M365, pero cada mensaje de plantilla tiene costo. Teams no tiene costo adicional para quien ya tiene licencia. Proponemos usar ambos (ARQUITECTURA §Canales).
3. **¿El equipo central sigue certificando a todos, o las entidades pueden dictar sesiones propias que cuenten para la certificación?** Esto define la escalabilidad real.
