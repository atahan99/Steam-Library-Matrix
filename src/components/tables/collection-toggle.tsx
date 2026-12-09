"use client"

import {
  useDashboard,
  useDashboardCollection,
  type DashboardCollection,
} from "@/components/dashboard/dashboard-context"
import { SegmentedControl } from "@/components/tables/segmented-control"
import { filterWishlistBaseGames } from "@/lib/utils/wishlist-base-game"
import { cn } from "@/lib/utils"

const COLLECTION_OPTIONS: { value: DashboardCollection; label: string }[] = [
  { value: "library", label: "Library" },
  { value: "wishlist", label: "Wishlist" },
]

type CollectionToggleProps = {
  className?: string
}

export const CollectionToggle = ({ className }: CollectionToggleProps) => {
  const { collection, setCollection } = useDashboardCollection()

  return (
    <SegmentedControl
      label="Collection"
      value={collection}
      options={COLLECTION_OPTIONS}
      onValueChange={setCollection}
      className={cn("w-auto shrink-0", className)}
    />
  )
}

export const WishlistEmptyHint = () => {
  const { profile, wishlistGames } = useDashboard()
  const { collection } = useDashboardCollection()
  const baseWishlistGames = filterWishlistBaseGames(wishlistGames)

  if (collection !== "wishlist" || baseWishlistGames.length > 0) {
    return null
  }

  return (
    <p className="text-sm text-muted-foreground" role="status">
      {profile.wishlistSyncError
        ? profile.wishlistSyncError
        : "Wishlist is empty or not synced yet. Make your Steam wishlist public, then refresh from Data Status."}
    </p>
  )
}
