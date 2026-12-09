# Self-hosting with Docker

First-time setup is in the [root README](../README.md#quick-start). This page covers what happens after that.

The image is a single container: the Next.js standalone server, SQLite, and the job worker running inside the server. Files are in [`docker/`](../docker/).

## What happens on start

[`docker/entrypoint.sh`](../docker/entrypoint.sh), in order:

1. Creates the database directory and fixes its ownership.
2. Runs migrations. On a new volume this creates an empty `matrix.db`.
3. Starts the server as the `nextjs` user.

Nothing is downloaded at start. Game data and the anti-cheat and Denuvo catalogs are fetched by background jobs after you import a profile, so a first sync starts from zero. A library of about 1,000 games takes roughly an hour, paced by Steam's storefront limit. Later profiles reuse what is already in the database.

Migrations run from a precompiled `dist/docker/db-migrate.cjs`, so the runtime image needs no `tsx`.

The live database is in the `matrix_db` named volume, so pulling a new image or rebuilding keeps your data.

## LAN access

Compose publishes port 3001 on every interface, so other devices on your network can open `http://<host>:3001`. To keep it on the host machine only, change the mapping in [`docker/compose.yml`](../docker/compose.yml):

```yaml
ports:
  - "127.0.0.1:3001:3000"
```

You can also bind to loopback and put a reverse proxy in front. The app has no login ([security.md](./security.md)), so don't expose it beyond your LAN. Docker's port publishing bypasses host firewalls like ufw.

### Hostnames

The app answers requests addressed to an IP address, `localhost`, a `*.local` name or a single-word name such as `nas`. A request for any other hostname gets `403 Host not allowed`. If you open the app under a real domain, list it in `docker/.env`:

```bash
SLM_ALLOWED_HOSTS=games.example.com
```

Set `APP_URL` to the same address if you want link previews to carry working image URLs.

## Configuration

Secrets go in `docker/.env`. Worker and batch settings are set in `compose.yml` and override the env files ([env.md](./env.md)).

The worker drains the queue by itself, so you don't need a scheduler or `CRON_SECRET`. To queue a job from a script on the host:

```bash
curl -X POST http://localhost:3001/api/jobs \
  -H "Content-Type: application/json" \
  -d '{"steamid":"76561190000000001","kind":"protondb","force":true}'
```

`kind` is one of the values in `ENRICHMENT_JOB_KINDS` ([`types.ts`](../src/lib/jobs/types.ts)): `hltb`, `app_details`, `protondb`, `achievements`, `anticheat`, `wishlist`, `anticheat_catalog`, `denuvo_catalog`, `steamspy`.

## Health

`GET /api/health` returns `{ ok, db, steamApiKey }`, where `db` is `ok`, `unconfigured` or `error` and `steamApiKey` is `ok` or `missing`. A failed database ping returns HTTP 503 with `ok: false`. The route is not rate limited. The Compose healthcheck calls it every 30 s.

## Upgrades

1. Back up the database ([database.md](./database.md#backup-and-restore)).
2. `docker compose -f docker/compose.yml pull` and then `up -d` (or `up --build -d` to build from source). Migrations run on start.
3. Check `curl -s http://localhost:3001/api/health`.

Stop the stack with `docker compose -f docker/compose.yml down`. `pnpm docker:up` and `pnpm docker:down` run the same commands.

Moving data from an older bind mount or project name: [docker/db/README.md](../docker/db/README.md).
