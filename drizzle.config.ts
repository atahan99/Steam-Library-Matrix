import { defineConfig } from "drizzle-kit"

export default defineConfig({
  schema: "./src/lib/db/schema/index.ts",
  dialect: "sqlite",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "file:./data/matrix.db",
  },
})
