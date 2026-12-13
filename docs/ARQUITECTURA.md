# Arquitectura técnica de Estela

Cumple los requisitos técnicos de la Secretaría General: backend de código abierto en Node.js / Python, frontend React + TypeScript responsivo, PostgreSQL, Docker + Kubernetes, APIs REST y compatibilidad con Azure y Microsoft 365.

## 1. Vista general

```mermaid
flowchart TB
  subgraph Usuarios
    S["Servidor / colaborador<br/>(celular, PWA)"]
    E["Enlace de entidad"]
    SG["Equipo central<br/>Secretaría General"]
    C["Ciudadano<br/>(QR, sin login)"]
  end

  subgraph Canales
    WA["WhatsApp Business<br/>Cloud API"]
    TM["Microsoft Teams<br/>(bot + pestaña)"]
    EXT["Extensión navegador<br/>Edge / Chrome (Lucero)"]
    MAIL["Correo (Graph API)"]
  end

  subgraph Azure["Azure (suscripción del Distrito)"]
    FD["Front Door + WAF"]
    subgraph AKS["AKS · Kubernetes"]
      WEB["web<br/>React + TS (Next.js)"]
      API["api<br/>Node.js (NestJS) · REST + OpenAPI"]
      AI["ai-service<br/>Python (FastAPI)"]
      WK["workers<br/>colas / jobs programados"]
    end
    PG[("Azure Database for<br/>PostgreSQL Flexible<br/>+ pgvector")]
    SB["Service Bus<br/>(colas de eventos)"]
    BLOB["Blob Storage<br/>(audios, PDFs, flyers)"]
    KV["Key Vault"]
    SP["Azure AI Speech<br/>(voz → texto)"]
    MON["Azure Monitor /<br/>App Insights"]
  end

  subgraph Externos
    CL["Claude (Microsoft Foundry)"]
    MO["Aula del Saber<br/>Moodle DASCD"]
    CR["Croma API<br/>SIGEP II"]
    ENC["Encuestas de satisfacción<br/>(exportes actuales)"]
    PBI["Power BI"]
    ENTRA["Microsoft Entra ID"]
  end

  S & E & SG --> FD --> WEB --> API
  C --> FD
  API <--> PG
  API --> SB --> WK
  WK --> AI --> CL
  AI --> SP
  WK <--> WA & TM & MAIL
  EXT --> API
  API --> BLOB
  WK <--> MO
  WK <--> CR
  WK <-- carga --> ENC
  PBI -->|DirectQuery a esquema analytics| PG
  WEB & API --> ENTRA
  API & WK & AI --> KV
  AKS --> MON
```

### Servicios

| Servicio | Tecnología | Responsabilidad |
|---|---|---|
| `web` | Next.js (React + TypeScript), PWA, Tailwind + shadcn/ui | App del servidor (diagnóstico, ruta, Liga Estela, Lucero, perfil), consola de la entidad, consola del equipo central, formulario ciudadano del QR (sin login) |
| `api` | Node.js + NestJS, TypeScript, Prisma ORM | REST con OpenAPI 3.1, autorización por rol y entidad, reglas de negocio (certificación, puntos, ligas), webhooks (WhatsApp, Teams, Bookings) |
| `ai-service` | Python + FastAPI, SDK `anthropic` | Lucero (chat), creación de casos, análisis de feedback de sesiones, resumen de calificaciones ciudadanas, borrador de newsletter, transcripción con Azure AI Speech |
| `workers` | Node.js + BullMQ sobre Service Bus (o Redis) | Cargas programadas (Moodle, Teams, encuestas, SIGEP), envío de mensajes, cierre de ligas semanales, encuesta de recordación a 3 meses, recálculo de vistas |
| `extension` | WebExtension Manifest V3 (TypeScript) | Lucero en el navegador: pausas, grounding, recordatorio del caso del día, acceso rápido a flashcards |

¿Por qué Node.js y Python? Node.js comparte tipos con el frontend (TypeScript de punta a punta). Python tiene mejores librerías para análisis de texto, audio y datos. Los dos están en la lista de preferencia de la entidad. Si hay que reducir, todo puede ir en Node.js: el SDK de Claude existe para TypeScript.

## 2. Identidad y roles

- **Microsoft Entra ID (SSO)** para servidores con cuenta institucional. Es lo que exige la compatibilidad con M365, y resuelve la rotación: cuando la entidad desactiva la cuenta, se corta el acceso pero la historia de la persona se conserva y se vuelve a vincular por documento cuando entra a otra entidad.
- **Contratistas sin cuenta M365**: acceso con código de un solo uso (OTP) por WhatsApp o correo, validado contra la lista que carga el enlace de su entidad.
- **Ciudadano**: sin login. El QR lleva un token opaco del servidor (`/c/{token}`), nunca su documento ni su nombre en la URL.

| Rol | Ve | Puede |
|---|---|---|
| `servidor` | Su trayectoria, sus calificaciones (privadas), su liga, su compicuidador | Inscribirse, practicar, crear casos, dar feedback |
| `enlace_entidad` | Agregados de su entidad, el ranking entre entidades y las sesiones propias | Cargar la nómina de atención, programar sesiones propias, aprobar casos de su entidad |
| `equipo_central` | Todo el Distrito (agregado) y el feedback de sesiones | Gestionar el catálogo, las sesiones, los casos y el newsletter, exportar |
| `admin` | Configuración | Gestionar roles e integraciones |

La autorización se aplica en la API y además con **Row Level Security de PostgreSQL** por `entidad_id`, para que un error en un endpoint no exponga datos de otra entidad.

## 3. Integraciones

### Microsoft 365

| Integración | API | Para qué |
|---|---|---|
| Asistencia a Miércoles de Servicio | Microsoft Graph · `onlineMeetings/{id}/attendanceReports` | Registrar asistencia automática de las ~400 personas por sesión, sin listas manuales |
| Bookings (transición) | Graph · `solutions/bookingBusinesses/{id}/appointments` | Leer las inscripciones que sigan entrando por Bookings mientras se migra |
| Teams | Bot Framework + app de Teams (pestaña con la PWA) | Lucero en Teams: pausas, caso del día, avisos de sesión. Sin costo de mensajería |
| Correo | Graph · `sendMail` | Certificados, recordatorios, newsletter por correo |
| Calendario | Graph · eventos | Agregar la sesión inscrita al calendario del servidor |
| Power BI | DirectQuery al esquema `analytics` de PostgreSQL, publicado en el workspace de la Secretaría | Mantener los tableros que el equipo ya usa, ahora alimentados por Estela |

### Aula del Saber Distrital (Moodle del DASCD)

- **Lectura** con los Web Services REST de Moodle (`core_completion_get_course_completion_status`, `gradereport_user_get_grade_items`, `core_enrol_get_enrolled_users`) usando un token de servicio que emite el DASCD.
- **Alternativa si el DASCD no da token**: exporte CSV periódico del curso 2235 que el equipo sube en la consola. El worker lo procesa igual.
- Al finalizar módulos del curso asincrónico se registra asistencia con `fuente = 'moodle'`.

### WhatsApp

| Uso | Mecanismo | Nota |
|---|---|---|
| Newsletter, cursos del mes, reconocimientos | **Canal de WhatsApp** (difusión uno a muchos) | Sin límite práctico de seguidores y sin ruido de respuestas |
| Comunidad y conversación | **Grupos pequeños por entidad o cohorte** (≤ 100), administrados por el enlace | Un grupo de 400+ se vuelve ruido. Grupos chicos sostienen la conversación |
| Lucero 1 a 1 (caso del día, pausas, recordatorios, OTP) | **WhatsApp Business Cloud API** (Meta) con webhook a `api` | Requiere número verificado de la Secretaría, plantillas aprobadas y **opt-in explícito** (Ley 1581 y política de Meta). Los mensajes iniciados por la plataforma tienen costo por conversación |

La creación y administración automática de grupos por API tiene restricciones en la plataforma de Meta. Por eso los grupos los crean los enlaces y Estela solo genera los enlaces de invitación y las listas.

### Croma (SIGEP II)

API de datos públicos del hackathon (`https://api.croma.run`, llave por equipo).

| Endpoint | Uso |
|---|---|
| `/co/sigep/entities-search/v1` (`department: "BOGOTÁ. D.C."`) | Catálogo maestro de entidades del Distrito: código SIGEP, NIT, sector, naturaleza |
| `/co/sigep/entity/v1` | Detalle de cada entidad: tipos de vinculación |
| `/co/sigep/servants-search/v1` (`entity_code`, `employment_type`) | **Denominador**: cuántos servidores y contratistas tiene cada entidad, para el % de la planta capacitada |

Reglas: límite de 100 llamadas cada 24 horas por endpoint (la carga se hace una vez por semana y se guarda en caché). **Solo se guardan conteos por entidad**, no los datos personales que devuelve SIGEP (minimización, Ley 1581). SIGEP no distingue quién atiende a la ciudadanía, así que el % oficial de la certificación de entidad (10 % de quienes atienden) usa la **nómina de atención que carga el enlace**. SIGEP da la referencia de toda la planta.

### Encuestas de satisfacción ciudadana actuales

Llegan como exportes `.xlsx` de la herramienta de encuestas (una hoja `Reporte` por canal). El worker las carga a `encuesta_canal_respuesta` (DATOS §3). Cuando haya acceso directo, se reemplaza el archivo por la API de la herramienta.

### API pública de Estela

REST con OpenAPI 3.1 en `/api/v1`. Recursos principales:

```
GET  /api/v1/me/trayectoria              # sesiones, certificaciones, luces, racha
GET  /api/v1/me/ruta                     # ruta recomendada
POST /api/v1/diagnosticos/{id}/respuestas
GET  /api/v1/sesiones?desde=&modalidad=&eje=
POST /api/v1/sesiones/{id}/inscripcion
POST /api/v1/sesiones/{id}/asistencia    # QR presencial
POST /api/v1/sesiones/{id}/feedback
GET  /api/v1/practica/hoy                # casos del día
POST /api/v1/practica/intentos
POST /api/v1/casos                       # desde el chat con Lucero
POST /api/v1/ciudadano/{token}/calificacion   # público, con rate limit y captcha
GET  /api/v1/entidades/{id}/indicadores
GET  /api/v1/distrito/indicadores
POST /api/v1/webhooks/whatsapp | /teams | /moodle
```

Otras entidades (Talento Humano, DASCD) pueden consumir la API con credenciales de cliente de Entra ID (OAuth 2.0 client credentials).

## 4. Inteligencia artificial

### Modelo

**Claude Opus 5.5 (`claude-opus-5-5`) en Microsoft Foundry**. Se contrata y se factura dentro de la suscripción Azure del Distrito (Microsoft Marketplace), con el cliente `AnthropicFoundry` del SDK oficial de Python. Foundry soporta **salidas estructuradas** (`output_config.format` con JSON Schema), que es lo que usamos para que cada respuesta de la IA llegue como datos validados y no como texto libre.

Para las tareas de alto volumen (resumir notas de voz, clasificar feedback), el equipo puede evaluar más adelante un modelo más pequeño como `claude-haiku-5-5`, midiendo primero que la calidad se mantenga.

Restricciones en Foundry que afectan el diseño: no hay **Message Batches**, así que los análisis nocturnos corren como jobs en nuestros workers, y no hay **Managed Agents**, así que el flujo de Lucero es un ciclo controlado por nuestro código.

### Usos

| Uso | Entrada | Salida estructurada | Control humano |
|---|---|---|---|
| **Lucero: crear un caso** | Conversación del servidor | `{titulo, canal, poblacion, eje, competencias[], situacion, opciones[{texto, es_correcta, explicacion}], referencia_manual, datos_personales_detectados}` | Enlace o equipo aprueba antes de publicar |
| **Lucero: coach** | Pregunta del servidor + Manual v3 (recuperado con pgvector) | Respuesta corta citando el capítulo del Manual | No (respuesta informativa). Si detecta crisis emocional, deriva a la ruta de bienestar de la entidad |
| **Personalizar casos por entidad** | Caso base + trámites reales de la entidad (de las encuestas) | Variante del caso para Catastro, Salud, Hábitat… | Revisión por muestreo |
| **Calificación ciudadana por voz** | Audio → Azure AI Speech → texto | `{resumen, sentimiento, atributos: {trato, claridad, tiempo, resolucion}, fortalezas[], oportunidades[]}` | No. El audio se borra después de transcribirlo |
| **Feedback de sesiones → acciones** | Comentarios de la sesión | `{temas[{tema, frecuencia, ejemplo}], acciones_sugeridas[{accion, prioridad}]}` | El equipo central decide |
| **Feedback continuo al servidor** | Calificaciones del mes + recomendación anterior | `{reconocimiento, sugerencia, seguimiento_a_sugerencia_anterior}` | No. Tono positivo forzado por el prompt |
| **Newsletter** | Métricas de la semana desde `analytics` | Borrador en Markdown + plantilla de WhatsApp | Aprobación en un clic |
| **Análisis de llamadas** (fase 2) | Transcripciones del call center (Línea 195) | Expresiones adecuadas e inadecuadas según el protocolo del canal telefónico | Requiere aviso de grabación vigente y acuerdo con la entidad |

### Salvaguardas

- **Anonimización antes de publicar**: el modelo marca nombres, documentos, direcciones y teléfonos. La API los reemplaza y no publica casos con `datos_personales_detectados` sin revisar.
- **Sin decisiones automáticas sobre personas**: la IA no evalúa el desempeño laboral. Las salidas al servidor son formativas y privadas.
- **Datos que salen al modelo**: solo texto necesario, sin documento de identidad. Despliegue en región de Azure con acuerdo de tratamiento de datos.
- **Evaluación**: conjunto de 30 casos reales anonimizados para medir la calidad de los casos generados antes de cada cambio de prompt.

## 5. Canales del día a día

| Perfil | Canal principal | Por qué |
|---|---|---|
| Presencial (CADE, SuperCADE, puntos propios) | PWA en el celular + WhatsApp | Sin computador fijo propio; momentos cortos entre turnos |
| Telefónico (Línea 195) / back office | Extensión de navegador + Teams | Están frente al computador toda la jornada |
| Territorial (gestores de convivencia, Ferias a tu servicio) | WhatsApp + PWA offline | Conectividad intermitente: la PWA guarda los casos del día en caché |

La **extensión de navegador** es para Edge y Chrome (el mismo código Manifest V3). Edge es el navegador corporativo habitual en entornos M365 y se puede distribuir por política de Intune, sin instalación manual. Muestra a Lucero en una esquina con un máximo de 3 avisos al día, en horarios que el servidor elige, y nunca interrumpe una llamada (se pausa si la pestaña del softphone está activa).

## 6. Despliegue

- **Contenedores**: un `Dockerfile` por servicio, imágenes en Azure Container Registry.
- **Kubernetes**: Azure Kubernetes Service (AKS) con Helm charts. Ambientes `dev`, `staging` y `prod` por namespace. Escalado horizontal (HPA) en `api` y `workers`, pensado para el pico de los miércoles a las 9 a. m.
- **Base de datos**: Azure Database for PostgreSQL Flexible Server, con alta disponibilidad por zona, backups de 35 días y la extensión `pgvector`.
- **Secretos**: Azure Key Vault con CSI driver, sin secretos en el repositorio.
- **CI/CD**: GitHub Actions o Azure DevOps (build → pruebas → escaneo de imagen → deploy con Helm).
- **Observabilidad**: Azure Monitor + Application Insights (OpenTelemetry).
- **Costo**: la mayoría de servicios tiene tier básico. Los costos variables son los mensajes de WhatsApp iniciados por la plataforma y las llamadas al modelo. Ambos se controlan con topes mensuales configurables.

Para el hackathon basta con `docker compose` (web, api, ai-service, postgres). Los manifiestos de Kubernetes quedan documentados.

## 7. Seguridad y Ley 1581 de 2012

| Requisito | Cómo se cumple |
|---|---|
| Autorización previa e informada | Pantalla de consentimiento en el primer ingreso (finalidad: formación y mejora del servicio), registrada en `consentimiento` con versión y fecha. Opt-in aparte para WhatsApp |
| Finalidad y minimización | Del ciudadano en el QR solo se guarda la calificación, el texto y datos demográficos opcionales (los mismos de las encuestas actuales). De SIGEP solo conteos |
| Datos sensibles | El diagnóstico socioemocional no es clínico. Las respuestas individuales solo las ve el servidor; la entidad ve agregados con n ≥ 5 |
| Derechos ARCO | El servidor puede descargar y borrar sus datos desde su perfil (`/me/datos`) |
| Seguridad | TLS 1.2+, cifrado en reposo, RLS por entidad, auditoría de accesos (`auditoria`), rate limit y captcha en el formulario ciudadano |
| Retención | Audios: se borran al transcribir. Calificaciones: 3 años. Cuentas inactivas: se anonimizan a los 24 meses |
| Encargado del tratamiento | Contrato con el proveedor de nube y modelo bajo las políticas de tratamiento de la Secretaría General |
