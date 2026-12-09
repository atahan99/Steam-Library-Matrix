# Architecture

Steam Library Matrix is a self-hosted dashboard. It imports a public Steam library and adds data Steam does not show in one place: Linux and Steam Deck compatibility, anti-cheat and Denuvo status, completion times, Mac and VR support, achievements, and SteamSpy review and tag data.

The runtime is one Next.js process and one SQLite file. There is no hosted backend and no bundled data. Setup is in the [README](../README.md), and the other files in [`docs/`](./README.md) cover operations.

## 1. Design principles

- Page loads read only from local SQLite. Every slow or rate-limited request to another site happens in a background job.
- Importing a library takes one or two Steam calls. Enrichment is the slow part and runs asynchronously.
- If a source is down, its column is empty for the affected games and the dashboard still loads.
- Background jobs are SQLite rows with saved cursors, so a restart resumes where it stopped.
- Cross-source matching is fuzzy, so the app stores how each match was made and how confident it was.
- A fresh install starts empty and fetches data only for the games in imported profiles.

## 2. System overview

The web UI, the API routes and the background worker run in the same process and share one database.

```mermaid
flowchart TB
  User([You, in a browser])
  subgraph App["Next.js app, one process"]
    UI["Dashboard UI<br/>(tables, filters, charts)"]
    API["API routes"]
    Worker["Background job worker"]
  end
  DB[("SQLite: matrix.db")]
  subgraph Sources["External data sources"]
    Steam["Steam Web API (keyed)"]
    Store["Steam storefront (unkeyed)"]
    Proton["ProtonDB"]
    HLTB["HowLongToBeat"]
    Spy["SteamSpy"]
    AC["AWACY / Denuvo curator / Levvvel (opt-in)"]
    AGW["AppleGamingWiki"]
  end

  User --> UI --> API
  API --> DB
  Worker --> DB
  API -. "import: fetch your library" .-> Steam
  Worker -. "enrich: fetch the extra data" .-> Sources
```

The stack is Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, shadcn/ui on Base UI, Recharts, `better-sqlite3` with Drizzle ORM and hand-written SQL migrations, Vitest, and a Playwright smoke test.

## 3. Data sources

| Source | Provides | Access |
| --- | --- | --- |
| Steam Web API (`api.steampowered.com`) | Owned games, playtime, profile, achievements, wishlist | Official, keyed (`STEAM_API_KEY`) |
| Steam storefront (`store.steampowered.com`) | Genres, categories, platforms, release date, Steam Deck rating, Denuvo notices, the Denuvo Watch curator list | Unofficial, unkeyed, throttled per IP |
| ProtonDB | Linux compatibility tier | Public summaries endpoint |
| HowLongToBeat | Main, extras and completionist times | The site's own search endpoint (no public API) |
| SteamSpy | Review counts, owner estimate, current players, user tags | Public API, 1 request per second |
| AreWeAntiCheatYet (AWACY) | Whether anti-cheat works on Linux | `games.json` on GitHub |
| Levvvel | Whether a game uses kernel-level anti-cheat | HTML table. Off unless `SLM_ENABLE_LEVVVEL=true` |
| AppleGamingWiki | Apple Silicon, Rosetta 2 and CrossOver ratings | `Special:CargoExport` |

The two Steam hosts are different services. The Web API is keyed and has a generous quota. The storefront ignores keys and limits by IP, and it is where rate-limit bans come from. Categories, platforms, Deck rating and Denuvo notices exist only on the storefront, so the app throttles those calls through one shared gate. Limits, cooldowns and fetch order are in [scraping.md](./scraping.md). Each source's terms are in the [README](../README.md#data-sources-and-terms).

## 4. Data model

Each game is stored once in `steam_games`. Each source has its own table keyed by `appid`, so profiles that own the same game share one cached row. Profiles link to games through library and wishlist tables. The AWACY, Levvvel, Denuvo and AppleGamingWiki catalogs are stored once per install.

| Table | Purpose |
| --- | --- |
| `steam_profiles` | Imported profiles (persona, avatar, level, country, sync timestamps) |
| `steam_games` | One row per app (name, icon, store URL) |
| `profile_games`, `profile_wishlist` | Library and wishlist links, with playtime on the library link |
| `steam_app_details` | Storefront details: type, genres, categories, platforms, release, Deck rating |
| `protondb_entries`, `howlongtobeat_entries`, `steamspy_entries` | One cached row per game and source |
| `anticheat_entries` | AWACY status, Levvvel kernel flag, Denuvo fields |
| `macos_compat_entries` | AppleGamingWiki ratings, matched by name |
| `profile_game_achievements` | Completion per profile and game |
| `profile_backlog`, `profile_backlog_goal` | Hand-picked play queue and monthly goal |
| `enrichment_jobs` | Background job queue ([§6](#6-the-job-worker)) |
| `data_refresh_log` | Refresh history per source, shown in Data Status |
| `awacy_catalog`, `levvvel_kernel_catalog`, `denuvo_anti_tamper_catalog`, `macos_compat_catalog` | Global catalogs |
| `anticheat_catalog_meta` | Catalog sync status and row counts |
| `steam_store_throttle` | Shared storefront request gap and cooldown |

Deleting a profile cascades to its library, wishlist and jobs. The schema is in `src/lib/db/schema/index.ts`. Migrations and backups are in [database.md](./database.md).

## 5. Core workflows

### Importing a profile

1. You paste a profile URL, vanity name or SteamID64. `src/lib/steam/parse-steam-input.ts` extracts the ID or vanity name with a regex and never fetches the URL you paste, so the endpoint has no SSRF surface.
2. The import route resolves the name and fetches the profile and owned games from the Steam Web API (`src/lib/steam/import-library.ts`).
3. It saves the profile, games and library links. Games that are no longer in the Steam answer are removed from the profile's library.
4. It queues one job per source (`FAST_SYNC_JOB_ORDER` in `src/lib/dashboard/full-profile-sync.ts`) and redirects to `/dashboard/{steamid}`.
5. After the response, a background task downloads the AppleGamingWiki catalog if it is empty and matches it to the library.

### Viewing and filtering

The dashboard layout calls `fetchDashboardWirePayload` (`src/lib/db/dashboard.ts`), which joins the library, wishlist and every enrichment table and returns a slim row per game with only the fields that tables, charts, filters and search read. Filtering, sorting, search and pagination run in the browser, with the current view stored in the URL.

Fields that only the game dialog shows are loaded when the dialog opens, from `GET /api/dashboard/{steamid}/game/{appid}`. The split keeps the page payload for a 1,000-game library near 1 MB of JSON.

Nothing on this path makes a network request to another site. While jobs run, the header polls `sync-status` for progress, which is computed from processed and total units so it never moves backwards.

## 6. The job worker

Enrichment means thousands of slow, rate-limited HTTP calls. They cannot run inside a web request, cannot all run at once, and must survive a restart. The worker is a durable queue stored in SQLite.

### Job kinds

The worker claims lower priority numbers first.

| Priority | Kinds | Notes |
| --- | --- | --- |
| 0 | `anticheat_catalog`, `denuvo_catalog` | Global catalogs that other steps depend on |
| 1 | `wishlist` | |
| 2 | `achievements` | |
| 3 | `anticheat` | Per-game anti-cheat and Denuvo matching |
| 4 | `protondb`, `app_details` | |
| 5 | `hltb` | Two requests at a time |
| 6 | `steamspy` | One request per second |

`app_details`, `protondb`, `achievements`, `hltb` and `steamspy` are registered sources (`src/lib/enrichment/sources/`) and share one per-appid loop in `run-registered-step.ts`. `wishlist`, `anticheat_catalog`, `denuvo_catalog` and `anticheat` are bespoke steps in `src/lib/jobs/run-step.ts`. Adding a source is described in [scraping.md](./scraping.md#add-a-source-enrichmentsource-registry).

A job row has a `payload` (target appids, `cursor`, accumulated `stats`, flags such as `force`, `missingOnly`, `anticheatPhase`, `followUpRound`) and a `progress` snapshot that the UI polls.

### Lifecycle

Enqueue (`src/lib/jobs/enqueue.ts`) inserts a pending job and returns the existing one if `(steamid, kind)` already has a `pending` or `running` job. The partial unique index `enrichment_jobs_one_active_per_kind` enforces this under a race, so pressing Refresh repeatedly creates no duplicates.

Scheduling (`src/lib/jobs/worker-tick-scheduler.ts`) starts a tick without waiting for it and caps concurrent ticks at `SLM_WORKER_PARALLEL_TICKS`. In Docker, `src/instrumentation.ts` runs ticks on an interval when `SLM_EMBED_JOB_WORKER=true`. Locally, `scripts/dev-cron-loop.ts` drives them.

Claiming (`src/lib/jobs/worker.ts`) runs in an `IMMEDIATE` transaction. It picks the highest-priority pending job whose `runAfter` has passed and sets it to `running` only if it is still `pending`, so two workers cannot take the same row. A tick claims at most one job per kind, so a long ProtonDB job cannot starve `app_details`.

A step processes a slice of the appid list starting at `cursor`, through `runConcurrentBatch`. It stops at the batch size or at `SLM_WORKER_TICK_BUDGET_MS`, whichever comes first, and saves the new cursor and merged stats.

| Step result | What happens |
| --- | --- |
| Done | The job is marked `completed` and a coverage follow-up may be queued |
| Not done, no error | Back to `pending` with the new cursor, runnable at once |
| Not done, step reported an error | Back to `pending` and wait 5, 10, 20, then 40 minutes. The fifth error in a row fails the job. A step that still advanced the cursor resets the count. |
| `SteamStoreCooldownError` | Back to `pending` with `runAfter` at the cooldown's end. Not counted as an attempt. |
| Any other thrown error | Retry after 60 s. The third consecutive throw fails the job. |
| Lock older than 10 minutes | `releaseStaleRunningJobs` resets the job to `pending` |

On boot, `prepareWorkerOnBoot()` releases every job a crash left `running` and deletes finished jobs older than 7 days.

Coverage follow-ups (`src/lib/jobs/enqueue-coverage-followup.ts`) queue a `missingOnly` retry when a finished job had failures or left gaps. They stop after 3 rounds so appids that always fail do not requeue forever. `denuvo_catalog` re-queues itself while the catalog is incomplete.

A game counts as done for a source once it has been checked, even when the answer is empty: a delisted store page, a Deck rating of `unknown`, a game without achievements, an HLTB title with no times, or an app SteamSpy does not know. These answers are stored with a timestamp and expire like any other row. Only transient errors such as rate limits and timeouts are retried.

The `anticheat` job has two phases. `catalog` matches every game against the in-memory catalogs with no per-game network calls. The same job then resets its cursor and switches to `denuvo`, the throttled store-page pass.

## 7. Matching logic

Community sources key data by game name, and names rarely line up: Steam has `ELDEN RING™`, HowLongToBeat has `Elden Ring`, a catalog may have `Elden Ring: Shadow of the Erdtree`.

### Anti-cheat and macOS

`src/lib/anticheat/match-from-indexes.ts` tries a Steam app ID match, then an exact normalized name, then a fuzzy match with a Levenshtein similarity of at least 0.85. The confidence is stored as `appid`, `exact-title`, `fuzzy-title` or `none`. AWACY and Levvvel are matched separately and merged.

AppleGamingWiki's table has no Steam app ID, so `src/lib/mac/sync-macos-compat.ts` uses the exact normalized name and then the same 0.85 fuzzy threshold. Matching runs after each import and from the Data Status refresh, not as a worker job.

### Denuvo

`src/lib/steam/denuvo/score-denuvo-status.ts` combines store-page DRM notices with the Denuvo Watch curator list:

| Evidence | Stored |
| --- | --- |
| Store page says "Denuvo Anti-Tamper" | true, high confidence |
| Store page says Denuvo was removed | false, high confidence |
| Only the curator lists it | true, medium confidence |
| Neither | unknown |

The UI shows "confirmed absent" only for a high-confidence store-page signal. A game missing from both lists is shown as unknown, because Steam does not reliably expose third-party DRM.

### HowLongToBeat

HLTB has no public API. The client (`src/lib/enrichment/hltb-client.ts`) finds the search endpoint by reading the site's JavaScript bundle, gets a session token, and retries once with a fresh session after a 401 or 403. A response without the expected `data` array throws, so an endpoint change is retried as a transient error and is not cached as "not found".

The matcher (`src/lib/enrichment/hltb-match.ts`) works in two gates.

1. Search. It tries up to five query variants: the cleaned name, the name without an edition suffix, the part before a subtitle, the base title, and the base title without a leading article. For each result list, `pickBestHltbHit` takes a hit with the same Steam app ID, then an exact normalized name, then a hit with the same base title. Otherwise it scores each hit from name similarity and token overlap. The score is multiplied by 0.4 when the numerals in the two titles differ ("Portal" and "Portal 2") and again when the hit links a different Steam app. A best score under 0.55 is a miss.
2. Detail page. `evaluateHltbDetailAcceptance` accepts when the detail page links the same Steam app. It accepts the same title with different edition words, because old games have several Steam apps and HLTB links only one of them. It rejects a different title that links another Steam app. With no link either way, it accepts a search confidence of 0.72 or more.

The stored row keeps the matched name, the confidence and how the match was made. A miss does not overwrite a row that already has times.

## 8. Decisions

### SQLite in one file

The app serves one household from one machine. A single file needs no database service and is backed up by copying it. WAL mode covers one writer and many readers. The cost is that everything runs on one machine, and concurrent writers need the `IMMEDIATE` job claims and the shared throttle row.

### A job queue in SQLite, not Redis

The queue is a table with a partial unique index, so it adds no service and Data Status can read it directly. Throughput is tied to one process, which is enough when Steam's storefront limit is the real bottleneck. `/api/cron/process-jobs` lets an outside scheduler drive ticks if the embedded worker is off.

### No bundled data

An earlier version shipped pre-fetched data for popular games so a new install looked full at once. That redistributed data whose terms do not allow it, so it was removed. A first sync now starts from zero and takes about an hour for 1,000 games.

### Network-free page loads

Dashboard pages and their API routes read SQLite and nothing else. A slow or failing source can delay a column but cannot slow or break a page, and all outbound traffic goes through the worker's limits.

### A CSP nonce per request

`src/proxy.ts` generates a nonce for each request and the policy uses `strict-dynamic`, so no inline script runs without it. This costs static rendering for pages and requires passing the nonce to libraries that inject styles.

### Docker on a LAN only

The app has no login. It is packaged as one container for a home network, with a Host allowlist and an Origin check in place of accounts. Putting it on the internet is out of scope ([security.md](./security.md)).

## 9. Running it

| | Local (development) | Docker (self-hosting) |
| --- | --- | --- |
| Run | `pnpm dev:all`: web server and `scripts/dev-cron-loop.ts` poller | One container, worker embedded (`SLM_EMBED_JOB_WORKER=true`) |
| Database | `./data/matrix.db` | Named volume `matrix_db`, created empty on first start |
| Port | 3000 | 3001 (reachable from the LAN) |

Do not set `SLM_EMBED_JOB_WORKER` locally. Both setups need a Steam Web API key, and the imported profile must be public. Docker details are in [self-hosting.md](./self-hosting.md), settings in [env.md](./env.md), and the security model in [security.md](./security.md).

## 10. File map

| Area | Key files |
| --- | --- |
| Database client and schema | `src/lib/db/client.ts`, `src/lib/db/schema/index.ts`, `db/migrations/` |
| Dashboard read path | `src/lib/db/dashboard.ts`, `src/lib/db/load-steam-game-join-rows.ts`, `src/lib/db/map-dashboard-game.ts`, `src/lib/dashboard/dashboard-wire.ts` |
| Job worker | `src/lib/jobs/worker.ts`, `run-step.ts`, `run-concurrent-batch.ts`, `enqueue.ts`, `worker-tick-scheduler.ts`, `enqueue-coverage-followup.ts`, `batch-config.ts` |
| Source registry | `src/lib/enrichment/sources/*` |
| Targets and TTLs | `src/lib/enrichment/resolve-enrichment-appids.ts`, `src/lib/enrichment/enrichment-ttl.ts` |
| Steam APIs | `src/lib/steam/steam-api.ts` (keyed), `steam-store.ts`, `steam-store-fetch.ts`, `fetch-steam-deck-compatibility.ts` (storefront) |
| ProtonDB, HLTB, SteamSpy | `src/lib/enrichment/protondb.ts`, `hltb-client.ts`, `hltb-match.ts`, `steamspy.ts`, `host-limiter.ts` |
| Anti-cheat and Denuvo | `src/lib/anticheat/*`, `src/lib/steam/denuvo/*` |
| macOS | `src/lib/mac/*`, `src/lib/db/macos-compat.ts` |
| Backlog | `src/lib/dashboard/backlog.ts`, `src/lib/db/profile-backlog.ts` |
| Security | `src/proxy.ts`, `src/lib/security/csp.ts`, `src/lib/security/host-allowlist.ts`, `src/lib/api/*` |
| Worker start | `src/instrumentation.ts` |
