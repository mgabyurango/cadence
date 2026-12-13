# Confía · reglas para Claude

Estas reglas valen para todo el repo y para todas las del equipo. Escríbele a la usuaria en español.

## Marca: Cuidadores de la Confianza

La marca que ve todo el mundo es **Cuidadores de la Confianza** (Confía es el nombre de la plataforma). El brand book completo, las reglas de las interfaces y los créditos a los referentes están en [`docs/MARCA.md`](docs/MARCA.md). El manual vivo de piezas está en la ruta **`/marca`** de la app.

**Regla principal para cualquier pantalla nueva o cambio de datos:** usa las piezas de `apps/web/src/components/marca/piezas.tsx` y los colores con nombre de `globals.css`. Para mostrar un dato distinto, cambia el dato dentro de la misma pieza; no inventes cajas, tarjetas ni estilos nuevos. Si de verdad hace falta una pieza nueva, créala en `piezas.tsx` siguiendo el manual y agrégala a `/marca`.

### Lo que no se hace

- Tarjetas con borde gris y esquinas redondeadas «de siempre», sombras grandes, degradados, emojis como íconos (tampoco ⭐ para los Puntos de Confianza: usa `<Luz />`).
- Íconos genéricos (engranaje, corazón, bombillo, ajedrez) para las temáticas: cada temática tiene su símbolo en `/public/marca/`.
- Fotos de banco o de personas sin permiso escrito. Por ahora, sin fotos: donde haría falta una imagen van estelas, Lucero o el símbolo de la temática.
- Escribir colores en hex. Usa las clases: `bg-lucero`, `text-ladrillo`, `bg-cerro-claro`, `font-display`…
- La tinta (`#1E2235`) como fondo de piezas grandes: es para texto y líneas.

### Colores

| Nombre | Clase | Hex | Para qué |
|---|---|---|---|
| Lucero | `lucero` | `#FFC233` | La estrella, los Puntos de Confianza y todo lo que ve la ciudadanía (QR, cordón) |
| Ladrillo | `ladrillo` | `#C4472D` (hover `ladrillo-oscuro` `#9C3520`) | Símbolo, Fundamentos, botón principal, el valor propio en gráficas |
| Cerro | `cerro` | `#2E7650` | Cultivando Confianza, «cumplida», líneas de meta |
| Aguacero | `aguacero` | `#2F5FA7` | Temática Técnicas |
| Curuba | `curuba` | `#E9687A` | Temática Socioemocionales (texto encima siempre en tinta) |
| Sietecueros | `sietecueros` | `#7B4FA6` | Temática Estratégicas |
| Tinta | `tinta` / `tinta-suave` | `#1E2235` / `#55586B` | Texto |
| Papel / Arena / Línea | `papel` / `arena` / `linea` | `#FAF6EE` / `#EFE9DC` / `#D8D0C0` | Fondo, fondos neutros, separadores |

Cada color tiene versión `-claro` para fondos suaves. Sobre Lucero y Curuba el texto va en tinta; sobre los demás, en blanco. En una pieza mandan máximo dos colores de acento.

### Letras y forma

- **Bricolage Grotesque** (`font-display`, ya va en `h1–h3`) para títulos y cifras; **Ancizar Sans** (fuente por defecto) para texto. Se cargan en `layout.tsx`.
- Cifras grandes en peso normal (no negrita). Títulos en semibold (600).
- Redondeo: 8 px campos, 16 px tarjetas, 24 px paneles, píldora para botones y etiquetas.
- Separar con líneas (1 px `linea`, o 3 px tinta arriba de un elemento) en vez de cajas.

### Programas y temáticas

- **Fundamentos de la Confianza** (ladrillo): 9 cursos = 9 ladrillos (4 técnicas, 3 estratégicas, 2 talleres socioemocionales) y la estrella encima = evaluación integradora. Avance: `<LadrillosFundamentos />`.
- **Cultivando Confianza** (cerro): diplomas numerados de 12 UA. Avance: `<PlantaCultivando />`, una hoja por diploma; la estrella crece con el tallo.
- **Temáticas**: Técnicas (aguacero), Socioemocionales (curuba), Estratégicas (sietecueros). Nombres, colores y símbolos en `components/marca/temas.ts`.

### Piezas (`components/marca/piezas.tsx`)

| Para mostrar… | Pieza |
|---|---|
| 2 a 4 cifras clave | `Cifras` (cifra grande con línea vertical a la izquierda) |
| Evolución por mes o pocas categorías | `GraficaPastillas` (valor en pastilla; el actual en ladrillo; meta punteada) |
| Comparar entidades o temas | `BarrasPastillas` |
| Posición frente a otros | `Ranking` (la fila propia en blanco) |
| Historia de una persona | `LineaTiempo` |
| Listas de personas o pendientes | `ElementoLista` (línea arriba, etiqueta, título; sin caja) |
| La acción de la semana | `PanelAccion` (una sola acción, con Lucero) |
| Casos e historias | `TarjetaCaso` (una `destacado` + lista al lado) |
| Sesión o curso certificado | `Estampilla` |
| Temática o programa | `EtiquetaTema` |
| Botones | `Accion` (principal ladrillo, `secundaria` arena) |
| Puntos | `Luz` |

En gráficas primero van los datos: Lucero nunca va dentro de una gráfica.

## Lucero (la mascota)

Lucero es la estrella de Cuidadores de la Confianza. Es **ella**: «Lucero está contenta». Es una estrella amarilla (Lucero `#FFC233`), gordita, de puntas redondas y sin borde, con una sombra un poco más oscura abajo, ojos grandes con brillo, mejillas curuba y boca sencilla. Personalidad: curiosa, optimista, trabajadora y llena de energía.

**Toda pantalla o pieza nueva que vea una persona lleva a Lucero** cuando hay un momento para ella: bienvenida, estados vacíos, cargas («Lucero está pensando…»), aciertos y logros, errores y 404, todo lo que redacta la IA, avisos y correos, la extensión y el material del pitch. Hacia la ciudadanía, solo pequeña en el QR. Nunca en diplomas ni dentro de gráficas.

### Cómo usarla

- **App web:** siempre con `<Lucero expresion="…" tamano={…} />` de `apps/web/src/components/lucero.tsx`. Imágenes en `apps/web/public/lucero/*.png` (256 px) y su original en `*.svg`.
- **Extensión:** `apps/extension/lucero/*.png`.
- **Caras nuevas:** se dibujan con el mismo cuerpo y se agregan en SVG y PNG con el mismo nombre. Cambia la cara y lo que tiene alrededor; el cuerpo nunca. No la deformes, no la recolorees, no le pongas texto encima.
- **Accesibilidad:** si el texto de al lado ya dice lo que pasa, déjala decorativa (alt vacío, lo normal). Si no, `decorativa={false}`. Animaciones con `motion-safe:`.

### Qué expresión usar

| Momento | Expresión |
|---|---|
| Bienvenida, saludo, logo, ícono | `feliz` |
| Acierto, caso publicado, pausa terminada | `celebrando` |
| Meta cumplida, certificación, clave afianzada | `logro` |
| Algo nuevo para ver (casos pendientes, novedades) | `emocionada` |
| Ánimo para seguir, racha, respuesta del chat, «qué hacer esta semana» | `motivada` |
| Gracias de la ciudadanía, buena calificación | `enamorada` |
| Descubrir algo, aterrizar en el presente | `sorprendida` |
| 404, «no lo sé», «deme un minuto» | `confundida` |
| Respuesta incorrecta («Casi. Mira por qué»), pensando, respirar | `pensativa` |
| La IA está trabajando (informes, análisis) | `concentrada` |
| Formación, cursos, diagnóstico, «por construir» | `estudiando` |
| Recordatorio de pausa, mucho tiempo seguido | `cansada` |
| Pausa corta, descanso | `cafe` |
| Pausa activa | `ejercicio` |
| Explorar la ciudad, mapa de puntos de atención | `explorando` |
| Cambio de sede, traslados | `viajando` |

### Voz de Lucero

- Habla en primera persona, tutea, es cálida y va al grano: frases cortas y nada de jerga.
- Nunca regaña ni culpa. Reconoce primero y sugiere después. Ej.: «Ibas bien. La próxima, confirma el radicado antes de despedirte».
- No inventa datos: si no sabe algo, lo dice.

## Perfiles de demo del funcionario

Siempre hay **dos perfiles** de funcionario para mostrar y probar cualquier pantalla del servidor:

| Perfil | Usuario | Estado |
|---|---|---|
| Daniela | `daniela` | **Empieza**: 1 de 9 cursos de Fundamentos, sin racha ni compi |
| Camilo | `camilo` | **Avanzado**: Fundamentos 2026, diagnóstico hecho, ruta Cultivando con 8 de 12 UA, QR con calificaciones, racha de 10 semanas y compi con una actividad por confirmar |

Toda pantalla nueva o cambio del lado del funcionario se revisa con los dos: así se ve tanto el estado vacío o inicial como el avanzado. Sus datos los arma `etl/perfiles_demo.py` (simulados; los corre `scripts/preparar-base.sh`). Las claves están en el README y solo sirven en local.
