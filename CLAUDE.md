# Confía · reglas para Claude

Estas reglas valen para todo el repo y para todas las del equipo. Escríbele a la usuaria en español.

## Marca: Lucero

Lucero es la mascota de Confía y la cara de toda la plataforma. Es **ella**: «Lucero está contenta», «Lucero está lista». Es una estrella amarilla de cinco puntas con la punta de abajo a la derecha roja (el guiño a la Estrella de Bogotá), borde vinotinto, ojos grandes con brillo, cachetes rosados y tenis rojos. Personalidad: curiosa, optimista, trabajadora y llena de energía.

**Toda pantalla o pieza nueva que vea una persona lleva a Lucero** cuando hay un momento para ella: encabezados, bienvenida, estados vacíos, cargas («Lucero está pensando…»), aciertos y logros, errores y 404, todo lo que redacta la IA (informes, análisis, chat), avisos y correos, la extensión del navegador y el material del pitch.

### Cómo usarla

- **App web:** siempre con el componente `<Lucero expresion="…" tamano={…} />` de `apps/web/src/components/lucero.tsx`. Las imágenes están en `apps/web/public/lucero/*.png` (256 px, fondo transparente).
- **Extensión:** `apps/extension/lucero/*.png`.
- **Fuente original:** la hoja de personaje con 16 expresiones. Si hace falta una expresión nueva, pídesela al equipo; **no la dibujes ni la generes**.
- **Prohibido:**
  - El emoji ⭐, el ✨ o una estrella SVG para representar a Lucero. ⭐ solo se usa como unidad de las **Luces**: «+10 Luces ⭐».
  - Deformarla, recolorearla, recortarle partes o ponerle texto encima.
- **En el tablero y las gráficas** primero van los datos. Lucero solo aparece en estados vacíos, cargas y en lo que redacta la IA, nunca dentro de una gráfica.
- **Accesibilidad:**
  - Si el texto de al lado ya dice lo que pasa, déjala decorativa (alt vacío, que es lo normal). Si no, usa `decorativa={false}`.
  - Las animaciones van con `motion-safe:`.
- **Contraste:** sobre amarillo (#FFCD00) se distingue por su borde vinotinto. Para que luzca más, ponla sobre blanco, crema o rosado.

### Qué expresión usar

| Momento | Expresión |
|---|---|
| Bienvenida, saludo, logo, ícono | `feliz` |
| Acierto, caso publicado, pausa terminada | `celebrando` |
| Meta cumplida, certificación, subir en la liga | `logro` |
| Algo nuevo para ver (casos pendientes, novedades) | `emocionada` |
| Ánimo para seguir, racha, respuesta del chat | `motivada` |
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
- Nunca regaña ni culpa. Reconoce primero y sugiere después.
- No inventa datos: si no sabe algo, lo dice.

### Colores de la marca

| Uso | Color |
|---|---|
| Amarillo Bogotá | `#FFCD00` |
| Rojo Bogotá | `#C8102E` (hover `#8A0C20`) |
| Amarillo claro de fondo | `#FFF6CC` |
| Texto | `#1D1D1B` |
| Texto secundario | `#5F5F5F` |
| Fondo de la app | `#F5F5F2` |

El vinotinto, el rosado y el crema de Lucero sirven para acentos y fondos suaves.
