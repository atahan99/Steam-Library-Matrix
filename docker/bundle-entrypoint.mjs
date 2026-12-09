import { mkdirSync } from "node:fs"
import { build } from "esbuild"

const outdir = "dist/docker"
mkdirSync(outdir, { recursive: true })

const shared = {
  bundle: true,
  platform: "node",
  format: "cjs",
  external: ["better-sqlite3"],
  alias: {
    "@": "./src",
  },
}

const outfile = `${outdir}/db-migrate.cjs`
await build({ ...shared, entryPoints: ["scripts/db-migrate.ts"], outfile })
console.log(`[docker:bundle-entrypoint] wrote ${outfile}`)
