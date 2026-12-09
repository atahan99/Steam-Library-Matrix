"use client"

import { useMemo } from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { useDashboard } from "@/components/dashboard/dashboard-context"
import { computeLibraryAchievementStats } from "@/lib/dashboard/achievement-stats"
import { buildCalculatorUrl } from "@/lib/steamdb/calculator-url"
import {
  formatAccountAgeYears,
  formatCountryDisplay,
  profileCountryToCalculatorCc,
} from "@/lib/steam/profile-display"
import { formatCount } from "@/lib/utils/format-playtime"
import { BrandIcon } from "@/components/icons/brand-icon"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"

export const ProfileOverviewHero = () => {
  const { profile, games } = useDashboard()

  const sourceUrl = useMemo(() => {
    const cc = profileCountryToCalculatorCc(profile.countryCode) ?? "us"
    return buildCalculatorUrl(profile.steamid, cc)
  }, [profile.steamid, profile.countryCode])

  const total = games.length
  const played = games.filter((g) => g.playtimeForeverMinutes > 0).length
  const percent = total > 0 ? Math.round((played / total) * 100) : 0

  const achievementStats = useMemo(
    () => computeLibraryAchievementStats(games),
    [games]
  )

  const badges = [
    profile.steamLevel !== undefined ? `Level ${profile.steamLevel}` : "Level —",
    formatAccountAgeYears(profile.accountCreatedAt) ?? "Account age —",
    formatCountryDisplay(profile.countryCode) ?? "Country —",
  ]

  return (
    <Card data-highlight>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <a
            href={profile.profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${profile.personaName} on Steam`}
            className="shrink-0 rounded-lg outline-none ring-offset-2 ring-offset-background focus-visible:ring-2 focus-visible:ring-ring"
          >
            {profile.avatarUrl ? (
              <Image
                src={profile.avatarUrl}
                alt={profile.personaName}
                width={56}
                height={56}
                className="size-14 rounded-lg border border-primary/30 object-cover"
                unoptimized
              />
            ) : (
              <div className="size-14 rounded-lg bg-muted" />
            )}
          </a>
          <div className="min-w-0 flex-1 basis-48">
            <h2 className="truncate text-xl font-semibold">{profile.personaName}</h2>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {badges.map((badge, index) => (
                <span
                  key={badge}
                  className={
                    index === 0 && profile.steamLevel !== undefined
                      ? "rounded-md bg-primary/15 px-2 py-0.5 text-xs text-primary"
                      : "rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground"
                  }
                >
                  {badge}
                </span>
              ))}
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={
              <a
                href={sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Open SteamDB calculator in a new tab"
                title="Account value and prices on SteamDB"
              />
            }
          >
            <BrandIcon brand="steamdb" className="size-3.5" />
            SteamDB Calculator
            <ArrowUpRight aria-hidden />
          </Button>
        </div>

        <div className="grid gap-x-6 gap-y-4 md:grid-cols-2">
          <div>
            <div className="mb-1 flex justify-between gap-2 text-sm text-muted-foreground">
              <span>
                {formatCount(played)} of {formatCount(total)} games played
              </span>
              <span className="shrink-0 tabular-nums">{percent}%</span>
            </div>
            <Progress value={percent} className="h-2" />
          </div>

          {achievementStats.hasData ? (
            <div>
              <div className="mb-1 flex justify-between gap-2 text-sm text-muted-foreground">
                <span>
                  {formatCount(achievementStats.completedCount)} of{" "}
                  {formatCount(achievementStats.trackableCount)} games with
                  achievements completed
                </span>
                <span className="shrink-0 tabular-nums">
                  {achievementStats.averageCompletionPercent}% avg
                </span>
              </div>
              <Progress
                value={achievementStats.averageCompletionPercent}
                className="h-2"
              />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Steam achievement completion not synced yet.{" "}
              <Link
                href={`/dashboard/${profile.steamid}/data-status`}
                className="text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Sync on Data Status
              </Link>
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
