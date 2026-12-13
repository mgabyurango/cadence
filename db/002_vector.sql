-- Opcional: búsqueda semántica (Manual v3 para Lucero, casos similares). Requiere pgvector
-- (la imagen pgvector/pgvector de docker-compose ya lo trae).
CREATE EXTENSION IF NOT EXISTS vector;
ALTER TABLE core.caso             ADD COLUMN IF NOT EXISTS embedding vector(1024);
ALTER TABLE core.manual_fragmento ADD COLUMN IF NOT EXISTS embedding vector(1024);
