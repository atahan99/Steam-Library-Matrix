import type { DashboardGame } from "@/types/dashboard"

export type PlaytimeRankDatum = {
  appid: number
  name: string
  iconUrl?: string
  minutes: number
}

/** Top `limit` games by the given playtime measure, longest first. */
export const buildPlaytimeRankData = (
  games: DashboardGame[],
  getMinutes: (game: DashboardGame) => number,
  limit = 10
): PlaytimeRankDatum[] =>
  [...games]
    .filter((g) => getMinutes(g) > 0)
    .sort((a, b) => getMinutes(b) - getMinutes(a))
    .slice(0, limit)
    .map((g) => ({
      appid: g.appid,
      name: g.name,
      iconUrl: g.iconUrl,
      minutes: getMinutes(g),
    }))

export const sumPlaytimeMinutes = (data: PlaytimeRankDatum[]): number =>
  data.reduce((sum, row) => sum + row.minutes, 0)
