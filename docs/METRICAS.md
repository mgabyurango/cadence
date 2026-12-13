# Cómo mide Confía el cambio

El reto pide mover cuatro indicadores y explicar cómo los mediría la Secretaría General. Los cuatro se calculan solos desde la base de datos ([DATOS.md](DATOS.md)) y se publican en `analytics` para la consola y para Power BI.

## 1. Los cuatro indicadores del reto

### 1.1 Cambio en la satisfacción

> (Satisfacción después − satisfacción antes) / satisfacción antes × 100, en las entidades o puntos que usen la solución.

**Fuente "antes"**: encuestas ciudadanas actuales por punto de atención (`staging.encuesta_canal_respuesta`). Ya hay datos del 1 de septiembre al 11 de diciembre de 2026.
**Fuente "después"**: las mismas encuestas en el periodo posterior, más las calificaciones del QR por servidor.

```sql
-- Por punto de atención: trimestre antes vs. trimestre después de la fecha de arranque del punto
WITH arranque AS (SELECT punto_nombre, fecha_inicio FROM analytics.despliegue_por_punto),
base AS (
  SELECT r.punto_nombre,
         CASE WHEN r.fecha <  a.fecha_inicio THEN 'antes'
              WHEN r.fecha >= a.fecha_inicio THEN 'despues' END AS periodo,
         r.trato, r.resuelto
  FROM staging.encuesta_canal_respuesta r
  JOIN arranque a USING (punto_nombre)
  WHERE r.fecha BETWEEN a.fecha_inicio - 90 AND a.fecha_inicio + 89)
SELECT punto_nombre,
       avg(trato) FILTER (WHERE periodo='antes')   AS trato_antes,
       avg(trato) FILTER (WHERE periodo='despues') AS trato_despues,
       100.0 * (avg(trato) FILTER (WHERE periodo='despues') - avg(trato) FILTER (WHERE periodo='antes'))
             / avg(trato) FILTER (WHERE periodo='antes') AS cambio_pct_reto,
       -- indicador complementario por el efecto techo (trato presencial ya en 4,83/5):
       100.0 * avg((trato <= 3)::int) FILTER (WHERE periodo='antes')   AS pct_bajo_antes,
       100.0 * avg((trato <= 3)::int) FILTER (WHERE periodo='despues') AS pct_bajo_despues
FROM base GROUP BY 1;
```

Reportamos la fórmula oficial del reto y además la **reducción del % de calificaciones 1–3** y del **% no resuelto**. Con un promedio de 4,83, una mejora real casi no mueve la media, pero sí se nota en las colas.

> **Nota:** el reto dice "satisfacción de los servidores". Si la Secretaría se refiere a la satisfacción **de los servidores con el entrenamiento** (no la de la ciudadanía), la misma fórmula se aplica a `core.feedback_sesion.satisfaccion`, antes y después de introducir Confía en cada sesión. El tablero muestra las dos.

### 1.2 Porcentaje de Cuidadores recurrentes

> Certificados del año con al menos una certificación anterior / total de certificados del año × 100.

```sql
SELECT c.anio,
       count(*) AS certificados,
       count(*) FILTER (WHERE EXISTS (
         SELECT 1 FROM core.certificacion prev
         WHERE prev.persona_id = c.persona_id AND prev.anio < c.anio)) AS recurrentes,
       round(100.0 * count(*) FILTER (WHERE EXISTS (
         SELECT 1 FROM core.certificacion prev
         WHERE prev.persona_id = c.persona_id AND prev.anio < c.anio)) / count(*), 1) AS pct_recurrentes
FROM core.certificacion c
GROUP BY c.anio ORDER BY c.anio;
```

Requisito: cargar las certificaciones históricas 2025 del Power BI (job `historico_powerbi`). Como la persona se identifica por `documento_hash` y no por cargo, **la recurrencia sobrevive a la rotación entre entidades**.

Qué la mueve: la ruta de quienes ya tienen experiencia (sesiones de ciclo 2 y 3 que no han tomado), las ligas y el compicuidador.

### 1.3 Porcentaje que recuerda los aprendizajes a tres meses

> Participantes que, tres meses después, identifican al menos un aprendizaje / total que responde × 100.

Mecanismo: 90 días después de cada sesión, Lucero pregunta por el canal preferido del servidor: *"Hace 3 meses estuviste en «Lenguaje claro». ¿Qué te quedó y cuándo lo usaste?"*. La IA compara la respuesta con el contenido de la sesión y marca `identifica_aprendizaje`. El equipo central revisa una muestra del 10 % para calibrar.

```sql
SELECT date_trunc('month', s.inicio) AS mes_sesion, c.nombre AS curso,
       count(*) AS respondieron,
       round(100.0 * avg(r.identifica_aprendizaje::int), 1) AS pct_recuerda
FROM core.recordacion_respuesta r
JOIN core.sesion s ON s.id = r.sesion_id JOIN core.curso c ON c.id = s.curso_id
GROUP BY 1,2;
```

Opcional y más objetivo: una prueba corta de 3 preguntas (`prueba_intento.momento = 'seguimiento_3m'`) comparada con la prueba post.

Qué la mueve: el diario del flyer, las flashcards con repaso espaciado y la práctica diaria con casos del mismo tema.

### 1.4 Porcentaje de uso activo

> Personas que la usan al menos una vez al mes / total con acceso × 100.

```sql
SELECT date_trunc('month', a.en) AS mes,
       count(DISTINCT a.persona_id) AS activos,
       (SELECT count(*) FROM core.persona p WHERE p.anonimizado_en IS NULL) AS con_acceso,
       round(100.0 * count(DISTINCT a.persona_id)
             / (SELECT count(*) FROM core.persona p WHERE p.anonimizado_en IS NULL), 1) AS pct_uso_activo
FROM core.actividad a
WHERE a.tipo <> 'login'                -- abrir la app no cuenta; tiene que hacer algo
GROUP BY 1 ORDER BY 1;
```

Cuentan las acciones en **cualquier canal**: un caso respondido por WhatsApp o una flashcard en la extensión. Así no medimos solo a quien abre la PWA.

Complementarios para el equipo central: retención a 30, 60 y 90 días por cohorte de registro, racha mediana y % de casos del día completados.

## 2. Metas propuestas para el piloto (6 meses, 5 entidades)

| Indicador | Línea base | Meta piloto |
|---|---|---|
| Uso activo mensual | 0 % (no existe) | ≥ 45 % |
| Recordación a 3 meses | No se mide | ≥ 70 % identifica al menos un aprendizaje |
| Recurrentes | Se calcula con el histórico 2025 | +10 puntos frente a 2025 |
| Satisfacción ciudadana (puntos del piloto) | Sep–dic 2026 por punto | −20 % en calificaciones 1–3 y −15 % en "no resuelto" frente a puntos de control |
| Casos creados por servidores y publicados | 0 | ≥ 150 |

## 3. ¿El entrenamiento cambia la atención? Diseño de evaluación

Queremos poder afirmar que **el cambio se debe al entrenamiento y no a otra cosa** (temporada, cambios en el trámite, más personal).

### 3.1 Antes vs. después por punto, con despliegue escalonado

No encendemos Confía en todos los puntos a la vez. Lo hacemos **por oleadas** (diseño *stepped-wedge*): por ejemplo, 5 SuperCADE en el mes 1, otros 5 en el mes 2, y así. En cada mes los puntos que aún no tienen Confía sirven de **control** de los que ya lo tienen. Se compara con **diferencias en diferencias**:

```
efecto = (después − antes)_puntos con Confía − (después − antes)_puntos aún sin Confía
```

Esto corrige la estacionalidad (diciembre no se parece a marzo) sin negarle la herramienta a nadie: todos la reciben, solo que en momentos distintos.

### 3.2 Con certificado vs. sin certificado (nivel servidor)

Gracias al QR, cada calificación guarda `servidor_certificado` en el momento de la atención.

```sql
SELECT canal, servidor_certificado,
       count(*) AS n,
       round(avg(trato),2) AS trato,
       round(100.0*avg((trato<=3)::int),1) AS pct_bajo,
       round(100.0*avg((NOT resuelto)::int),1) AS pct_no_resuelto
FROM core.calificacion_ciudadana
WHERE en > now() - interval '6 months'
GROUP BY 1,2;
```

Cuidado al leerlo: quien se certifica puede ser, de entrada, más comprometido (sesgo de selección). La comparación más fuerte es **la misma persona antes y después de certificarse** (efectos fijos por servidor), que el tablero muestra como "evolución de tu calificación" y la Secretaría ve agregada.

### 3.3 Qué ve la Secretaría General el lunes

1. Los **4 indicadores** con su tendencia y la meta.
2. El **mapa de entidades**: % de la planta certificado y si cumple el 10 %, más el ranking.
3. **Efecto estimado** del piloto (diferencias en diferencias) con su intervalo de confianza.
4. **Lo que dicen los servidores** de las sesiones, convertido por la IA en 3 a 5 acciones concretas para el diseño de las próximas clases.
5. **Lo que dice la ciudadanía**: temas frecuentes en "no resuelto" por entidad, que alimentan nuevos casos de práctica.
6. El **borrador del newsletter** de la semana, listo para aprobar.
