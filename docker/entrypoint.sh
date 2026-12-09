#!/bin/sh
set -e

mkdir -p /app/data/db
chown -R nextjs:nodejs /app/data/db
chmod 775 /app/data/db

if [ -z "$DATABASE_URL" ]; then
  export DATABASE_URL="file:/app/data/db/matrix.db"
fi

if [ -z "$STEAM_API_KEY" ]; then
  echo "[entrypoint] WARNING: STEAM_API_KEY is not set — Steam import will fail until you add it to docker/.env or the repo-root .env" >&2
fi

echo "[entrypoint] applying database migrations..."
node dist/docker/db-migrate.cjs

chown -R nextjs:nodejs /app/data/db

exec su-exec nextjs "$@"
