"use client"

import { useEffect, useMemo, useState } from "react"
import { GameThumb } from "@/components/tables/game-cell"
import {
  useDashboard,
  useGameDetail,
  useGameSearch,
} from "@/components/dashboard/dashboard-context"
import { searchDashboardGames } from "@/lib/dashboard/search-games"
import { Badge } from "@/components/ui/badge"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { formatPlaytime } from "@/lib/utils/format-playtime"
import { sanitizeSearchQuery } from "@/lib/utils/sanitize-text-input"

export const GameSearchDialog = () => {
  const { games, wishlistGames, profile } = useDashboard()
  const { open, setOpen } = useGameSearch()
  const { openGameDetail } = useGameDetail()
  const [search, setSearch] = useState("")

  useEffect(() => {
    if (!open) setSearch("")
  }, [open])

  const results = useMemo(
    () => searchDashboardGames(games, wishlistGames, search, 20),
    [games, wishlistGames, search]
  )

  const handleSelect = (appid: number) => {
    setOpen(false)
    openGameDetail(appid)
  }

  return (
    // Not CommandDialog: it renders the title outside the popup, so a closed dialog
    // still exposes an h2 ahead of the page h1. Inside DialogContent it mounts only when open.
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        className="top-1/3 translate-y-0 overflow-hidden rounded-xl! p-0 sm:max-w-lg"
        showCloseButton={false}
      >
        <DialogHeader className="sr-only">
          <DialogTitle>Search games</DialogTitle>
          <DialogDescription>
            {`Search library and wishlist for ${profile.personaName}`}
          </DialogDescription>
        </DialogHeader>
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Type a game name…"
            value={search}
            onValueChange={(value) => setSearch(sanitizeSearchQuery(value))}
          />
          <CommandList>
            <CommandEmpty>
              {search.trim() ? `No games match "${search.trim()}"` : "Type to search games"}
            </CommandEmpty>
            <CommandGroup heading="Games">
              {results.map((hit) => (
                  <CommandItem
                    key={hit.game.appid}
                    value={`${hit.game.name} ${hit.game.appid}`}
                    onSelect={() => handleSelect(hit.game.appid)}
                  >
                    <GameThumb iconUrl={hit.game.iconUrl} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{hit.game.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {hit.game.playtimeForeverMinutes > 0
                          ? formatPlaytime(hit.game.playtimeForeverMinutes)
                          : "Unplayed"}
                      </p>
                    </div>
                    <Badge variant="outline" className="shrink-0 capitalize">
                      {hit.collection}
                    </Badge>
                  </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
