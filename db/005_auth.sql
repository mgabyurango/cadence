-- Acceso a la plataforma: usuario y contraseña (creados por el equipo) y sesiones.
-- El ingreso con Microsoft (Entra ID) usa core.persona.entra_oid / correo y no guarda contraseña.
CREATE TABLE IF NOT EXISTS core.credencial (
  persona_id    uuid PRIMARY KEY REFERENCES core.persona(id) ON DELETE CASCADE,
  usuario       text UNIQUE NOT NULL,                -- en minúsculas
  clave_hash    text NOT NULL,                       -- scrypt$<salt base64>$<hash base64>
  actualizado_en timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS core.sesion_acceso (   -- core.sesion ya existe: son las sesiones de entrenamiento
  token_hash  bytea PRIMARY KEY,                     -- sha256 del token de la cookie; el token nunca se guarda
  persona_id  uuid NOT NULL REFERENCES core.persona(id) ON DELETE CASCADE,
  rol         text NOT NULL,                         -- rol con el que entró
  metodo      text NOT NULL CHECK (metodo IN ('clave','microsoft')),
  creada_en   timestamptz NOT NULL DEFAULT now(),
  expira_en   timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS sesion_acceso_persona_idx ON core.sesion_acceso (persona_id);
