-- P2 · Trazabilidad con los documentos del equipo EHS.
-- insumo_ehs: las 4 hojas de "Diagnóstico y cronograma de Entrenamiento 2026.xlsx" tal como vienen (hoja + fila de Excel).
--   La carga la hace etl/cargar_insumos_ehs.py desde data/raw/ (el archivo no se sube al repo).
-- insumo_familia: correspondencia fila → familia. Es una PROPUESTA revisada por tema; la valida el equipo EHS.
CREATE TABLE IF NOT EXISTS academico.insumo_ehs (
  hoja       text NOT NULL CHECK (hoja IN ('CI','TC','AC','ME')),  -- CONSOLIDADO DE INSUMOS, TEMATICAS POR CICLO, AGENDAMIENTO POR CICLOS, MATRIZ PARA EJE TEMÁTICO 2026
  fila       int  NOT NULL,                                        -- número de fila en Excel
  celdas     jsonb NOT NULL,                                       -- {encabezado: valor} con el texto original
  archivo    text NOT NULL,
  cargado_en timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (hoja, fila)
);

CREATE TABLE IF NOT EXISTS academico.insumo_familia (
  hoja       text NOT NULL,
  fila       int  NOT NULL,
  familia_id text REFERENCES academico.familia(id),   -- NULL = etiqueta transversal (inspiración)
  etiqueta   text,                                    -- 'inspiracion' cuando no es familia
  origen     text NOT NULL,                           -- 'especificacion_v2' | 'pregunta_diagnostico'
  revision   text NOT NULL CHECK (revision IN ('coherente','parcial','no_coincide')),
  nota       text,
  validado_ehs boolean NOT NULL DEFAULT false,
  UNIQUE (hoja, fila, familia_id, etiqueta)
);
