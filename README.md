# Steam Library Matrix

Import a public Steam profile and get one dashboard for the whole library: Linux and Steam Deck compatibility, anti-cheat and Denuvo status, completion times, Steam reviews, Mac and VR support, achievements and backlog.

It runs on your own machine as one Next.js process with one SQLite file. Nothing is bundled: the app fetches data for your games from each source after you import a profile.

![Demo: landing page, then the Overview, Library, Backlog, ProtonDB and HowLongToBeat pages of an imported library](docs/images/demo.gif)

## Features

- Overview: playtime, completion and most-played lists, the library's average Steam review score, and a link to the SteamDB calculator.
- Library: every owned game with OS icons, playtime and review score, plus search, filters, sorting and CSV export.
- Achievements: completion across the library, with near-100% and never-started filters.
- Backlog: unplayed stats, quick wins, almost there, hidden gems and gathering dust lists, a personal queue with a monthly goal, and a random picker.
- Genres: game counts and playtime by store genre or community tag.
- ProtonDB: Linux and Steam Deck tiers with a clickable chart.
- HowLongToBeat: main, extras and completionist times with match confidence.
- Anti-Cheat: Linux status from Are We Anti-Cheat Yet, Denuvo status, and kernel anti-cheat from Levvvel if you turn that source on.
- Mac and VR: Apple Silicon, Rosetta 2 and CrossOver ratings from AppleGamingWiki, native macOS and VR support.
- Compare: the games several profiles have in common.
- Global search (⌘K / Ctrl+K), eleven colour themes including a light one, an About page with sources and credits, and Data Status with progress and health per source.

Community data and fuzzy name matching mean some values will be missing or wrong. Low-confidence matches are labeled. When a source changes its site, Data Status shows that source as failed with the error, and the parser needs an update.

## Screenshots

| Landing | Overview |
| :---: | :---: |
| ![Landing page with the import form, source orbit and scrolling game covers](docs/images/landing.png) | ![Dashboard overview with playtime, completion and most-played lists](docs/images/overview.png) |

| Library | Game card |
| :---: | :---: |
| ![Library table with OS icons, playtime and Steam review scores](docs/images/library.png) | ![Game card with ProtonDB tier, Steam Deck status, completion times, reviews and tags](docs/images/game-card.png) |

| Backlog | ProtonDB |
| :---: | :---: |
| ![Backlog page with quick wins, almost there, hidden gems and gathering dust lists](docs/images/backlog.png) | ![ProtonDB page with tier distribution, filters and compatibility table](docs/images/protondb.png) |

| HowLongToBeat | Anti-Cheat |
| :---: | :---: |
| ![HowLongToBeat page with completion times, match confidence and missing-data states](docs/images/howlongtobeat.png) | ![Anti-Cheat page with Linux status bars and the anti-cheat table](docs/images/anticheat.png) |

| Mac Support | Page not found |
| :---: | :---: |
| ![Mac Support page with Apple Silicon, Rosetta 2 and CrossOver ratings](docs/images/mac.png) | ![The 404 page with a game-over illustration](docs/images/not-found.png) |

## Tech stack

| Layer | What it uses |
| --- | --- |
| App | Next.js 16 (App Router) and React 19, in TypeScript |
| UI | Tailwind CSS 4, shadcn/ui components on Base UI, lucide icons |
| Data | SQLite in WAL mode through better-sqlite3, with Drizzle for queries and plain SQL migrations |
| Background work | A job queue stored in SQLite, run by a worker inside the Next.js process |
| Validation | Zod for request input |
| Tests | Vitest for unit tests, Playwright for a browser smoke test |
| Packaging | Docker image on Node 22 Alpine, built for amd64 and arm64 and published to GHCR |
| CI | GitHub Actions: type check, lint, unit tests, migration check, dependency audit, build, smoke test |

## How it works

```mermaid
flowchart LR
  U["Browser"] -->|"import or refresh"| API["API routes<br/>Host and Origin check,<br/>rate limit"]
  API -->|"enqueue"| Q["Job queue<br/>rows in SQLite"]
  Q -->|"claim, resume, retry"| W["In-process worker<br/>one step per source"]
  EXT["Steam, ProtonDB,<br/>HowLongToBeat, SteamSpy,<br/>Are We Anti-Cheat Yet,<br/>AppleGamingWiki"] -->|"one shared<br/>storefront throttle"| W
  W -->|"results and<br/>'no data' rows"| DB[("SQLite<br/>library and<br/>cached results")]
  API -->|"save library"| DB
  DB -->|"read only"| UI["Dashboard pages<br/>and Data Status"]
```

- Dashboard pages read only from SQLite. Every slow or rate-limited request runs in a background job, so a page load never waits on another site.
- Jobs are rows in SQLite. A partial unique index allows one active job per profile and source, workers claim jobs in an `IMMEDIATE` transaction, and each step saves a cursor. A 1,000-game sync survives a restart.
- All storefront requests share one throttle row in SQLite. A cooldown pauses storefront jobs until it ends without using up their retries.
- A confirmed "no data" answer is cached with an expiry, and network errors are retried later. The UI tells the two apart.
- Community sites key games by name. The HowLongToBeat matcher accepts a result that carries the same Steam app ID, otherwise scores name variants, penalizes a different number in the title, and stores the confidence with each match.

[docs/architecture.md](docs/architecture.md) has the details and the reasons behind the main decisions.

## Quick start

You need Docker and a Steam Web API key.

1. Sign in at [steamcommunity.com/dev/apikey](https://steamcommunity.com/dev/apikey) and register a key with `localhost` as the domain name.
2. Start the container:

```bash
docker run -d --name steam-library-matrix --restart unless-stopped \
  -p 3001:3000 \
  -e STEAM_API_KEY=your-key \
  -e SLM_EMBED_JOB_WORKER=true \
  -v matrix_db:/app/data/db \
  ghcr.io/atahan99/steam-library-matrix:latest
```

3. Open [http://localhost:3001](http://localhost:3001) and paste a public profile URL, vanity name or SteamID64. The profile must be public, with game details visible.

The image is [`ghcr.io/atahan99/steam-library-matrix`](https://github.com/atahan99/Steam-Library-Matrix/pkgs/container/steam-library-matrix), built for amd64 and arm64 on every push to `main`. To update, `docker pull` the image, then remove and re-run the container. The database stays in the `matrix_db` volume.

### With Compose

Compose adds a health check, tighter container permissions, log size limits and a faster worker poll.

```bash
git clone https://github.com/atahan99/Steam-Library-Matrix.git
cd Steam-Library-Matrix
cp docker/.env.example docker/.env
```

Set `STEAM_API_KEY` in `docker/.env`, then:

```bash
docker compose -f docker/compose.yml pull
docker compose -f docker/compose.yml up -d
```

Use `up --build -d` to build from your checkout instead.

### Check that it is ready

```bash
curl -s http://localhost:3001/api/health
```

It should report `"ok":true` and `"steamApiKey":"ok"`.

### The first sync

A fresh install starts with an empty database. The dashboard opens as soon as the library is imported, and the worker fills in each source in the background. Data Status shows progress per source.

A library of about 1,000 games takes roughly an hour the first time. Steam's storefront allows about 200 requests per 5 minutes per IP, and that limit sets the pace. Keep the app running until it finishes. Results are cached per game, so a second profile on the same install only fetches the games the first one did not have.

## Configuration

The only required setting is `STEAM_API_KEY`. [docs/env.md](docs/env.md) lists every variable and its default. Three are worth knowing about:

| Variable | When you need it |
| --- | --- |
| `SLM_ALLOWED_HOSTS` | You open the app under a real domain name, for example behind a reverse proxy. IP addresses, `localhost`, `*.local` names and single-word hostnames such as `nas` work without it. |
| `SLM_ENABLE_LEVVVEL` | You want the kernel anti-cheat column. It is off by default; [docs/data-sources.md](docs/data-sources.md) says why. |
| `APP_URL` | You share links to the app and want their preview images to resolve. Set it to the address people open. |

Other devices on your network can reach the app at `http://<this-machine>:3001`. The app has no login, so keep the port off the internet. [docs/self-hosting.md](docs/self-hosting.md) covers LAN access, reverse proxies, upgrades and backups.

## Data sources and terms

The [MIT licence](LICENSE) covers the code. It does not cover the data the app fetches, and no third-party data ships with the code or the Docker image.

Each install fetches data for the games in the profiles you import and keeps it in your local SQLite file. The sources are the Steam Web API and storefront, ProtonDB, Are We Anti-Cheat Yet, AppleGamingWiki, SteamSpy and HowLongToBeat. Levvvel's kernel anti-cheat list is off unless you enable it, because its terms forbid scraping.

[docs/data-sources.md](docs/data-sources.md) lists each source with its terms, how the app treats it, what is stored locally, and how a source owner can ask for a change. Steam Library Matrix is an independent project and is not affiliated with Valve or any of these sources.

## Development

You need Node 22 and pnpm.

```bash
git clone https://github.com/atahan99/Steam-Library-Matrix.git
cd Steam-Library-Matrix
pnpm install
cp .env.example .env
```

Set `STEAM_API_KEY` in `.env`, then:

```bash
pnpm db:migrate
pnpm dev:all
```

Open [http://localhost:3000](http://localhost:3000). `dev:all` runs the app and the job worker, so leave `SLM_EMBED_JOB_WORKER` unset. On pnpm 11 you may need `pnpm approve-builds better-sqlite3`.

| Command | What it does |
| --- | --- |
| `pnpm dev:all` | App and job worker |
| `pnpm typecheck` | TypeScript check |
| `pnpm lint` | ESLint |
| `pnpm test` | Unit tests |
| `pnpm test:e2e` | Playwright smoke test against a production build (run `pnpm build` first) |
| `pnpm db:migrate` | Apply SQL migrations to `./data/matrix.db` |
| `pnpm bootstrap` | Import and enrich a profile from the command line |

CI runs the type check, lint, unit tests, a migration check, a dependency audit, a production build and the smoke test.

Never commit `.env`, `docker/.env` or any `.db` file.

## Documentation

| Doc | What it covers |
| --- | --- |
| [docs/architecture.md](docs/architecture.md) | How the system fits together, and the decisions behind it |
| [docs/self-hosting.md](docs/self-hosting.md) | Running the Docker image, LAN access, upgrades |
| [docs/env.md](docs/env.md) | Every environment variable and its default |
| [docs/database.md](docs/database.md) | SQLite, migrations, backups |
| [docs/data-sources.md](docs/data-sources.md) | Each data source, its terms, and what is stored locally |
| [docs/scraping.md](docs/scraping.md) | Rate limits, the job pipeline, adding a source |
| [docs/security.md](docs/security.md) | Open routes, rate limits, CSP, secrets |
| [SECURITY.md](SECURITY.md) | How to report a vulnerability |

## License

[MIT](LICENSE) for the code. The data the app fetches belongs to its sources; see [docs/data-sources.md](docs/data-sources.md).
