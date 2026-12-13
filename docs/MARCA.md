# Marca e interfaces · Cuidadores de la Confianza

Brand book v1 (diciembre 2026). Lo diseñó Persona 2 con Claude y el equipo lo aprobó antes de pasarlo a la app. El brand book visual completo (12 páginas: marca, arquitectura, color, letras, programas, temáticas, Lucero, gamificación, diploma, carné y QR, flyer, boletín/presentación/video) y las pantallas de referencia están en el lienzo de diseño del equipo. Copia en imágenes de todas sus páginas: [`docs/marca/lienzo/`](marca/lienzo/README.md). En la app, el manual vivo de piezas está en **`/marca`**. Las reglas cortas para Claude están en [`CLAUDE.md`](../CLAUDE.md).

## 1. La marca

- **Cuidadores de la Confianza** es la marca madre: la que ven la ciudadanía, las entidades y los servidores (carné, cordón, QR, flyers, diplomas). **Confía** es el nombre de la plataforma.
- **Lema:** «La confianza se cuida».
- **Símbolo:** la **C** de Cuidadores y de Confianza abraza la estrella amarilla de la marca Bogotá. La C va en ladrillo: el rojo de Bogotá bajado de tono, el color de la ciudad de ladrillo.
- **Personalidad:** cálida, confiable, clara, bogotana. Hablamos como un buen compañero de trabajo: directo, sin regañar y sin palabras de oficina.
- Se apoya en la marca Bogotá (amarillo de la estrella, rojo bajado a ladrillo) pero no la copia.

Archivos: `apps/web/public/marca/simbolo.svg` (a color), `simbolo-tinta.svg` (una tinta), `simbolo-sobre-oscuro.svg`, `icono.svg` (app y redes).

## 2. Arquitectura

| Nivel | Nombre | Color | Símbolo |
|---|---|---|---|
| Marca madre | Cuidadores de la Confianza | Ladrillo + Lucero | La C que abraza la estrella |
| Programa 1 (obligatorio, una vez) | Fundamentos de la Confianza | Ladrillo | 9 ladrillos en pirámide (4 técnicas, 3 estratégicas, 2 socioemocionales) y la estrella encima = evaluación integradora |
| Programa 2 (después de Fundamentos, se renueva) | Cultivando Confianza | Cerro | La estrella que brota de un ladrillo: Cultivando crece sobre Fundamentos. Una hoja por diploma (12 UA cada uno) |
| Temática | Técnicas | Aguacero | Las puntas de la estrella forman una lista: el paso a paso |
| Temática | Socioemocionales | Curuba | Dos puntas que se apoyan una en la otra y forman la A de Bogotá |
| Temática | Estratégicas | Sietecueros | Puntas que crecen hacia una meta |

Cómo se escribe: «Cuidadores de la Confianza · Fundamentos», «Cuidadores de la Confianza · Cultivando Confianza #2». Temáticas con el nombre corto. Los tres símbolos de temática se arman con la misma pieza (la punta redondeada de la estrella) para que sean de la misma familia y no los íconos de siempre.

## 3. Color

Los colores de Bogotá, bajados de tono. Cada uno tiene un trabajo fijo (ver la tabla en `CLAUDE.md`). Proporción: 58 % papel, 15 % lucero, 12 % ladrillo, el resto entre tinta (solo texto) y temáticas. **La tinta va en las letras, no de fondo.** Contraste: sobre lucero y curuba el texto va en tinta; sobre ladrillo, cerro, aguacero y sietecueros, en blanco. Como texto sobre papel solo sirven ladrillo, cerro, aguacero y sietecueros.

## 4. Letras y forma

- **Bricolage Grotesque** para títulos, cifras y botones. **Ancizar Sans** para todo el texto (la diseñaron para la Universidad Nacional de Colombia; es pública y gratuita).
- Redondeo como las puntas de la estrella: 8 / 16 / 24 px y píldora. Sin sombras grandes: una línea de 1 px separa.
- **Elemento gráfico: las estelas.** Trazos gruesos que terminan en una estrella: el camino que va dejando cada persona. Entran por un borde y nunca tapan texto.
- **Lo que no hacemos:** degradados, emojis como íconos, fotos de banco, íconos de siempre, tarjetas con borde gris «de IA».

## 5. Lucero

La mascota se queda con el nombre **Lucero**. Versión 2026: estrella gordita, puntas redondas, sin borde vinotinto ni tenis ni punta roja; funciona igual en 24 px que en un pendón. 16 caras con los mismos nombres de antes (tabla en `CLAUDE.md`). Cambia la cara y lo que tiene alrededor; el cuerpo nunca.

## 6. Gamificación

- **Puntos de Confianza:** los puntos del día a día (antes se llamaban «Luces»; en la base siguen en `core.evento_luces`). Se ganan por participar, nunca por acertar. Ícono: la estrella pequeña (`/marca/luz.svg`, componente `<Luz />`), nunca el emoji. No dependen de la nota que pone la ciudadanía.
- **Estampillas:** una por cada curso o sesión certificada. Borde perforado como estampilla de correo; el color dice la temática; se coleccionan en el perfil como un álbum.
- **Insignias y diplomas:** Fundamentos (ladrillo, una vez) y Cultivando (cerro, numerados). El diploma de Fundamentos lleva la textura de ladrillo (`/marca/patron-ladrillo.svg`).

## 7. Lo que ve la ciudadanía

Todo lo que mira la ciudadanía va en **amarillo Lucero con texto en tinta**: cordón, carné, QR de mesa «¿Cómo te atendí?» y la pantalla del QR. Mensaje único: a esta persona la están entrenando y tu calificación cuenta. El QR siempre lleva al formulario de esa persona; mínimo 3 × 3 cm impreso; nunca prometer nada a cambio de una buena nota.

## 8. Interfaces

Celular para el funcionario y la ciudadanía; computador para el enlace de entidad y la Secretaría General. Se arman **solo con las piezas** de `apps/web/src/components/marca/piezas.tsx` (manual en `/marca`). Cambiar qué datos se muestran = cambiar el dato dentro de la pieza, no rediseñar.

| Pieza | Para qué |
|---|---|
| `Cifras` | 2 a 4 cifras clave, grandes y delgadas, separadas por una línea vertical |
| `GraficaPastillas` / `BarrasPastillas` | Comparar meses o entidades; el valor va en una pastilla, el propio en ladrillo, la meta punteada en cerro |
| `Ranking` | Posición frente a otros, con la fila propia resaltada |
| `LineaTiempo` | Trayectoria de una persona |
| `ElementoLista` | Listas sin cajas: línea gruesa arriba, etiqueta y título |
| `PanelAccion` | La acción de la semana, una sola, con Lucero |
| `TarjetaCaso` | Casos e historias: una grande y una lista al lado; sin fotos |
| `LadrillosFundamentos` / `PlantaCultivando` | Avance en los programas |
| `Estampilla`, `EtiquetaTema`, `Accion`, `Luz` | Básicos |

Sin fotos de personas por ahora. Donde haría falta una imagen van estelas, Lucero o el símbolo de la temática.

## 9. El equipo: Cadence

Cadence es el equipo que presenta (cuatro integrantes). Su marca va solo en la firma de presentaciones y documentos; no compite con la del proyecto.

- **Símbolo:** cuatro barras de alturas distintas, una por integrante, como un compás. **Nombre:** «cadence» en Fraunces ExtraBold, todo en minúscula y del mismo peso.
- **Color:** frambuesa `#C2417A`, ciruela `#2B1B2A` (texto), rubor `#F7DCE5` y hueso `#F6F1EC`. No usa el amarillo de la estrella.
- **Idea:** cadencia es ritmo constante; eso propone la solución: entrenar un poco todos los días.
- **Nombre de la plataforma:** en revisión. Por ahora sigue «Confía»; las opciones Estela, Compás y Tinto están en el lienzo.

## 10. Referentes y créditos

Las interfaces toman la **forma de mostrar datos y contenido** de estos proyectos. Los colores, las letras, la estrella y los símbolos son propios; no copiamos su tipografía ni sus piezas.

- **Brand Estonia** — sistema de marca país de Estonia, gestionado por Enterprise Estonia ([brand.estonia.ee](https://brand.estonia.ee), [estonia.ee](https://estonia.ee), «estonia in numbers»). **Referente principal.** Es un gran proyecto de diseño que muestra cifras de gobierno de forma contundente sin abrumar. De ahí salen: las gráficas con el valor en una pastilla, las filas de cifras grandes separadas por una línea vertical, el ranking con número en cuadro y la fila propia resaltada, la línea de tiempo y el bloque de historias que mezcla una pieza grande con una lista.
- **Human Development Reports del PNUD** ([hdr.undp.org](https://hdr.undp.org)): el tono sobrio y profesional; la línea gruesa arriba de cada elemento con etiqueta corta y título, sin cajas; título grande a la izquierda y contenido a la derecha.
- **Nu Colombia** ([nu.com.co](https://nu.com.co), página de inicio): el bloque de bienvenida grande y redondeado con un panel blanco encima que tiene una sola acción.
- **Loopi** (brand book de un equipo del Makers Fellowship): referente de formato para el brand book, por salirse de la presentación convencional.
- También probamos el estilo editorial de **Arqdis** (Universidad de los Andes) para las interfaces; lo descartamos porque se alejaba del brand book.
