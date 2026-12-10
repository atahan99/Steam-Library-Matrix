import { and, eq, inArray, lt, sql } from "drizzle-orm"
import { getDb } from "@/lib/db/client"
import { profileBacklog, profileGames } from "@/lib/db/schema"
import type { SteamOwnedGame } from "@/types/steam"

const CHUNK_SIZE = 150

/** Upserts the fetched library and returns the sync timestamp written to every row. */
export const upsertProfileGames = async (
  steamid: string,
  games: SteamOwnedGame[]
): Promise<Date> => {
  const db = getDb()
  const now = new Date()

  for (let i = 0; i < games.length; i += CHUNK_SIZE) {
    const chunk = games.slice(i, i + CHUNK_SIZE).map((g) => ({
      steamid,
      appid: g.appid,
      playtimeForeverMinutes: g.playtimeForever,
      playtime2weeksMinutes: g.playtime2Weeks,
      lastSyncedAt: now,
    }))
    await db.insert(profileGames).values(chunk).onConflictDoUpdate({
      target: [profileGames.steamid, profileGames.appid],
      set: {
        // excluded.* is the incoming row; a bare column ref would write the old value back
        playtimeForeverMinutes: sql`excluded.playtime_forever_minutes`,
        playtime2weeksMinutes: sql`excluded.playtime_2weeks_minutes`,
        lastSyncedAt: now,
      },
    })
  }
  return now
}

/**
 * Drops games the profile no longer owns: rows the sync at `syncedAt` did not touch.
 * Their backlog entries go with them, so the queue never lists a game that is gone.
 */
export const deleteProfileGamesNotSyncedSince = async (
  steamid: string,
  syncedAt: Date
) => {
  getDb().transaction((tx) => {
    const stale = and(
      eq(profileGames.steamid, steamid),
      lt(profileGames.lastSyncedAt, syncedAt)
    )
    const appids = tx
      .select({ appid: profileGames.appid })
      .from(profileGames)
      .where(stale)
      .all()
      .map((row) => row.appid)
    for (let i = 0; i < appids.length; i += CHUNK_SIZE) {
      tx.delete(profileBacklog)
        .where(
          and(
            eq(profileBacklog.steamid, steamid),
            inArray(profileBacklog.appid, appids.slice(i, i + CHUNK_SIZE))
          )
        )
        .run()
    }
    tx.delete(profileGames).where(stale).run()
  })
}
