# Imagen de una sola vez para `docker compose up`: deja la base lista para la demo
# (migraciones, encuestas, usuarios, simulación y casos) con scripts/preparar-base.sh.
FROM python:3.12-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends postgresql-client nodejs npm \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /srv
COPY etl/requirements.txt etl/requirements.txt
RUN pip install --no-cache-dir -r etl/requirements.txt
# crear-usuario.mjs solo necesita el paquete pg (no todo Next)
COPY apps/web/scripts apps/web/scripts
RUN cd apps/web && npm init -y >/dev/null && npm install --no-audit --no-fund pg@8
COPY db db
COPY etl etl
COPY scripts/preparar-base.sh scripts/preparar-una-vez.sh scripts/
CMD ["scripts/preparar-una-vez.sh"]
