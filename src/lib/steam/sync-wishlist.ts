import {
  setWishlistSyncError,
  syncProfileWishlist,
} from "@/lib/db/profile-wishlist"
import { isNextDynamicApiScopeError } from "@/lib/env/runtime-env"
import {
  fetchSteamWishlist,
  PRIVATE_WISHLIST_MESSAGE,
} from "@/lib/steam/fetch-wishlist"
import { resolveWishlistItemsFromStore } from "@/lib/steam/resolve-wishlist-metadata"
import { getErrorMessage } from "@/lib/utils/get-error-message"

export const shouldPersistWishlistSyncError = (error: unknown): boolean => {
  if (isNextDynamicApiScopeError(error)) return false
  const message = getErrorMessage(error)
  return !message.includes("called outside a request scope")
}

export const sanitizeWishlistSyncError = (
  message?: string | null
): string | undefined => {
  if (!message?.trim()) return undefined
  if (message.includes("called outside a request scope")) return undefined
  return message
}

export type WishlistSyncResult = {
  count: number
  error?: string
}

export const syncSteamWishlist = async (
  steamid: string
): Promise<WishlistSyncResult> => {
  try {
    const fetched = await fetchSteamWishlist(steamid)
    const { items, upsertMeta } = await resolveWishlistItemsFromStore(fetched)
    try {
      await syncProfileWishlist(steamid, items, upsertMeta)
      return { count: items.length }
    } catch (dbError) {
      const message = getErrorMessage(dbError)

      if (shouldPersistWishlistSyncError(dbError)) {
        try {
          await setWishlistSyncError(steamid, message)
        } catch (error) {
          console.warn(
            `[wishlist] Failed to persist sync error for ${steamid}:`,
            error
          )
        }
      }

      return { count: 0, error: message }
    }
  } catch (error) {
    const message =
      getErrorMessage(error) || PRIVATE_WISHLIST_MESSAGE

    if (shouldPersistWishlistSyncError(error)) {
      try {
        await setWishlistSyncError(steamid, message)
      } catch (error) {
        console.warn(
          `[wishlist] Failed to persist sync error for ${steamid}:`,
          error
        )
      }
    }

    return { count: 0, error: message }
  }
}
