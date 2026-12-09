import { eq, inArray, sql } from "drizzle-orm"
import { getDb } from "@/lib/db/client"
import {
  profileWishlist,
  steamGames,
  steamProfiles,
} from "@/lib/db/schema"
import type { WishlistGameUpsertMeta } from "@/lib/steam/resolve-wishlist-metadata"
import { dedupeWishlistItems } from "@/lib/steam/resolve-wishlist-metadata"
import { getSteamStoreUrl } from "@/lib/utils/steam-url"
import { isPlaceholderGameName } from "@/lib/utils/placeholder-game-name"
import type { SteamWishlistItem } from "@/types/steam"

const CHUNK_SIZE = 150

export const upsertWishlistGames = async (
  items: SteamWishlistItem[],
  meta: WishlistGameUpsertMeta[] = items.map((item) => ({
    appid: item.appid,
    name: item.name,
  }))
) => {
  if (items.length === 0) return

  const db = getDb()
  const now = new Date()
  const metaByAppid = new Map(meta.map((entry) => [entry.appid, entry]))
  const appids = items.map((item) => item.appid)

  const existingRows = await db
    .select({
      appid: steamGames.appid,
      name: steamGames.name,
      iconUrl: steamGames.iconUrl,
      logoUrl: steamGames.logoUrl,
    })
    .from(steamGames)
    .where(inArray(steamGames.appid, appids))

  const existingByAppid = new Map(
    existingRows.map((row) => [
      row.appid,
      {
        name: row.name,
        iconUrl: row.iconUrl,
        logoUrl: row.logoUrl,
      },
    ])
  )

  for (let i = 0; i < items.length; i += CHUNK_SIZE) {
    const chunk = items.slice(i, i + CHUNK_SIZE).map((item) => {
      const entry = metaByAppid.get(item.appid)
      const existing = existingByAppid.get(item.appid)
      const resolvedName = entry?.name ?? item.name
      const name =
        existing && !isPlaceholderGameName(existing.name)
          ? existing.name
          : resolvedName

      return {
        appid: item.appid,
        name,
        iconUrl:
          existing?.iconUrl ??
          entry?.logoUrl ??
          existing?.logoUrl ??
          null,
        logoUrl: entry?.logoUrl ?? existing?.logoUrl ?? null,
        storeUrl: getSteamStoreUrl(item.appid),
        updatedAt: now,
      }
    })
    await db.insert(steamGames).values(chunk).onConflictDoUpdate({
      target: steamGames.appid,
      set: {
        name: sql`CASE WHEN ${steamGames.name} = 'App ' || ${steamGames.appid} THEN excluded.name ELSE ${steamGames.name} END`,
        iconUrl: steamGames.iconUrl,
        logoUrl: steamGames.logoUrl,
        storeUrl: steamGames.storeUrl,
        updatedAt: now,
      },
    })
  }
}

const updateWishlistProfileFields = async (
  steamid: string,
  fields: {
    wishlist_last_synced_at?: string | null
    wishlist_sync_error?: string | null
  }
) => {
  const db = getDb()
  await db
    .update(steamProfiles)
    .set({
      wishlistLastSyncedAt: fields.wishlist_last_synced_at
        ? new Date(fields.wishlist_last_synced_at)
        : fields.wishlist_last_synced_at === null
          ? null
          : undefined,
      wishlistSyncError:
        fields.wishlist_sync_error === null
          ? null
          : fields.wishlist_sync_error ?? undefined,
      updatedAt: new Date(),
    })
    .where(eq(steamProfiles.steamid, steamid))
}

export const syncProfileWishlist = async (
  steamid: string,
  items: SteamWishlistItem[],
  upsertMeta?: WishlistGameUpsertMeta[]
) => {
  const db = getDb()
  const now = new Date()
  const dedupedItems = dedupeWishlistItems(items)

  await upsertWishlistGames(dedupedItems, upsertMeta)

  db.transaction((tx) => {
    tx.delete(profileWishlist)
      .where(eq(profileWishlist.steamid, steamid))
      .run()

    for (let i = 0; i < dedupedItems.length; i += CHUNK_SIZE) {
      const chunk = dedupedItems.slice(i, i + CHUNK_SIZE).map((item) => ({
        steamid,
        appid: item.appid,
        addedAt: item.addedAt ? new Date(item.addedAt * 1000) : null,
        lastSyncedAt: now,
      }))
      tx.insert(profileWishlist).values(chunk).onConflictDoNothing().run()
    }
  })

  await updateWishlistProfileFields(steamid, {
    wishlist_last_synced_at: now.toISOString(),
    wishlist_sync_error: null,
  })
}

export const setWishlistSyncError = async (
  steamid: string,
  message: string
) => {
  await updateWishlistProfileFields(steamid, {
    wishlist_sync_error: message,
  })
}
