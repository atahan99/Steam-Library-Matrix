"use client"

import { PageIntro } from "@/components/dashboard/page-intro"
import { SourceStatusCard } from "@/components/dashboard/source-status-card"
import { dashboardPageIntros } from "@/content/dashboard-pages"
import { AnticheatCatalogBrowseCard } from "@/components/dashboard/anticheat-catalog-browse-card"
import { AnticheatCatalogStatusCard } from "@/components/dashboard/anticheat-catalog-status-card"
import { DataStatusSection } from "@/components/dashboard/data-status/data-status-section"
import { DataStatusSummary } from "@/components/dashboard/data-status/data-status-summary"
import { DataSourceHealthPanel } from "@/components/dashboard/data-status/data-source-health-panel"
import { useDashboard } from "@/components/dashboard/dashboard-context"
import { hasMeaningfulAntiCheatData } from "@/lib/anticheat/stats"
import {
  countSteamDeckCoverage,
  hasAuthoritativeSteamDeckStatus,
} from "@/lib/dashboard/steam-deck-coverage"
import {
  countAchievementsEnrichedGames,
  countAchievementsResolvedGames,
} from "@/lib/enrichment/achievements-lookup-outcome"
import {
  countHltbEnrichedGames,
  countHltbResolvedGames,
} from "@/lib/enrichment/hltb-lookup-outcome"
import { formatCount } from "@/lib/utils/format-playtime"
import { isUnreleasedGame } from "@/lib/utils/parse-release-date"
import { hasMacCompatData, hasPlatformData } from "@/lib/utils/platform-support"
import type { DashboardGame } from "@/types/dashboard"
import { hasSteamSpyData, isSteamSpyResolved } from "@/lib/enrichment/steamspy-coverage"

const hasProtonCoverage = (g: DashboardGame) => {
  if (isUnreleasedGame(g.steamDetails?.releaseDate)) return true
  return Boolean(g.protondb?.tier && g.protondb.tier !== "unknown")
}

const uniqueEnrichGames = (games: DashboardGame[], wishlistGames: DashboardGame[]) => {
  const byAppid = new Map<number, DashboardGame>()
  for (const game of [...games, ...wishlistGames]) {
    byAppid.set(game.appid, game)
  }
  return [...byAppid.values()]
}

export const DataStatusContent = ({ levvvelEnabled }: { levvvelEnabled: boolean }) => {
  const { profile, games, wishlistGames, sourceHealth } = useDashboard()
  const libraryTotal = games.length
  const wishlistTotal = wishlistGames.length
  const enrichGames = uniqueEnrichGames(games, wishlistGames)
  const enrichTotal = enrichGames.length
  const unreleasedCount = enrichGames.filter((g) =>
    isUnreleasedGame(g.steamDetails?.releaseDate)
  ).length
  const hltbEnriched = countHltbEnrichedGames(enrichGames)
  const hltbResolved = countHltbResolvedGames(enrichGames)
  const achievementsEnriched = countAchievementsEnrichedGames(games)
  const achievementsResolved = countAchievementsResolvedGames(games)
  const protonWithData = enrichGames.filter(hasProtonCoverage).length
  const anticheatWithData = enrichGames.filter(hasMeaningfulAntiCheatData).length
  const deckCoverage = countSteamDeckCoverage(enrichGames)
  const appDetailsWithData = enrichGames.filter(hasPlatformData).length
  const macWithData = enrichGames.filter(hasMacCompatData).length
  const enrichmentPercent =
    enrichTotal > 0 ? Math.round((appDetailsWithData / enrichTotal) * 100) : 0

  const maxChecked = (getter: (g: DashboardGame) => string | undefined) => {
    const dates = enrichGames
      .map(getter)
      .filter(Boolean)
      .map((d) => new Date(d!).getTime())
    return dates.length ? new Date(Math.max(...dates)).toISOString() : profile.lastSyncedAt
  }

  return (
    <div className="flex flex-col gap-8">
      <PageIntro
        title="Data Status"
        description={dashboardPageIntros["data-status"]}
      />

      <DataStatusSummary
        libraryTotal={libraryTotal}
        wishlistTotal={wishlistTotal}
        enrichTotal={enrichTotal}
        enrichmentPercent={enrichmentPercent}
        lastProfileSync={profile.lastSyncedAt}
      />

      <DataSourceHealthPanel entries={sourceHealth} />

      <DataStatusSection
        title="Steam core"
        description="Library, wishlist, and Steam Web API metadata."
      >
        <SourceStatusCard
          title="Steam library"
          source="steam"
          directEndpoint="/api/steam/refresh?force=true"
          lastChecked={profile.lastSyncedAt}
          totalGames={libraryTotal}
          withData={libraryTotal}
          ttlHours={12}
        />
        <SourceStatusCard
          title="Steam wishlist"
          source="steam_wishlist"
          jobKind="wishlist"
          lastChecked={profile.wishlistLastSyncedAt}
          totalGames={wishlistTotal}
          withData={wishlistTotal}
          errorMessage={profile.wishlistSyncError}
        />
        <SourceStatusCard
          title="Steam app details"
          source="steam_app_details"
          jobKind="app_details"
          lastChecked={maxChecked((g) => g.steamDetails?.lastCheckedAt)}
          totalGames={enrichTotal}
          withData={appDetailsWithData}
          ttlHours={168}
        />
        <SourceStatusCard
          title="Steam achievements"
          source="steam_achievements"
          jobKind="achievements"
          lastChecked={maxChecked((g) => g.achievements?.lastCheckedAt)}
          totalGames={libraryTotal}
          withData={achievementsEnriched}
          resolvedCount={achievementsResolved}
          coverageNote={
            achievementsResolved >= libraryTotal &&
            achievementsEnriched < libraryTotal
              ? `Lookup complete. ${formatCount(libraryTotal - achievementsEnriched)} titles have no Steam achievements.`
              : "Fetched from the Steam API per profile · needs public game details"
          }
        />
      </DataStatusSection>

      <DataStatusSection
        title="Compatibility"
        description="Steam Deck from store app details and the Deck compatibility API. ProtonDB and Mac compatibility (AppleGamingWiki) are enriched separately."
      >
        <SourceStatusCard
          title="Steam Deck compatibility"
          source="steam_deck_compatibility"
          jobKind="app_details"
          lastChecked={maxChecked((g) => g.steamDetails?.lastCheckedAt)}
          totalGames={enrichTotal}
          withData={enrichGames.filter(hasAuthoritativeSteamDeckStatus).length}
          coverageNote={`Verified / Playable / Unsupported: ${formatCount(deckCoverage.authoritative)} · Unknown: ${formatCount(deckCoverage.unknown)}. Library re-sync and Steam app details both refresh Deck status.`}
        />
        <SourceStatusCard
          title="ProtonDB"
          source="protondb"
          jobKind="protondb"
          lastChecked={maxChecked((g) => g.protondb?.lastCheckedAt)}
          totalGames={enrichTotal}
          withData={protonWithData}
          ttlHours={168}
          coverageNote={
            unreleasedCount > 0
              ? `Not yet released (skipped): ${formatCount(unreleasedCount)}`
              : "Pending = not yet fetched for your library"
          }
        />
        <SourceStatusCard
          title="Mac compatibility (AppleGamingWiki)"
          source="macos_compat"
          directEndpoint={`/api/dashboard/${profile.steamid}/macos-compat/refresh`}
          lastChecked={maxChecked((g) => g.macosCompat?.lastCheckedAt)}
          totalGames={enrichTotal}
          withData={macWithData}
          ttlHours={720}
          coverageNote="Apple Silicon, Rosetta 2, and CrossOver ratings from AppleGamingWiki, matched by game name"
        />
      </DataStatusSection>

      <DataStatusSection
        title="Anti-cheat"
        description="Global catalogs, profile linking, and browse tools."
      >
        <AnticheatCatalogStatusCard levvvelEnabled={levvvelEnabled} />
        <SourceStatusCard
          title="Anti-cheat (profile link)"
          source="anticheat"
          jobKind="anticheat"
          lastChecked={maxChecked((g) => g.antiCheat?.lastCheckedAt)}
          totalGames={enrichTotal}
          withData={anticheatWithData}
          errorMessage={profile.anticheatLinkError}
          coverageNote={
            levvvelEnabled
              ? "Links your library against the AWACY + Levvvel catalogs"
              : "Links your library against the AWACY catalog"
          }
          ttlHours={168}
        />
      </DataStatusSection>

      <DataStatusSection
        title="Browse catalogs"
        description="Search AWACY, Levvvel, and Denuvo Anti-Tamper tables stored in the database."
        fullWidth
      >
        <AnticheatCatalogBrowseCard />
      </DataStatusSection>

      <DataStatusSection
        title="Other"
        description="Completion time estimates from HowLongToBeat, and Steam review scores, owners and tags from SteamSpy."
      >
        <SourceStatusCard
          title="HowLongToBeat"
          source="howlongtobeat"
          jobKind="hltb"
          lastChecked={maxChecked((g) => g.hltb?.lastCheckedAt)}
          totalGames={enrichTotal}
          withData={hltbEnriched}
          resolvedCount={hltbResolved}
          ttlHours={720}
          showMissingOnlyAction
          coverageNote={
            hltbResolved >= enrichTotal && hltbEnriched < enrichTotal
              ? `Lookup complete. ${formatCount(enrichTotal - hltbEnriched)} titles have no HowLongToBeat listing.`
              : "Pending = not yet fetched for your library"
          }
        />
        <SourceStatusCard
          title="SteamSpy"
          source="steamspy"
          jobKind="steamspy"
          lastChecked={maxChecked((g) => g.steamspy?.lastCheckedAt)}
          totalGames={libraryTotal}
          withData={games.filter(hasSteamSpyData).length}
          resolvedCount={games.filter(isSteamSpyResolved).length}
          ttlHours={168}
          coverageNote="Review counts, owner estimates, peak players and tags · ~1 request per second, so a large library takes a while"
        />
      </DataStatusSection>
    </div>
  )
}
