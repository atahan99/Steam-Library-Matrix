export type ProtonDbTier =
  | "platinum"
  | "gold"
  | "silver"
  | "bronze"
  | "borked"
  | "native"
  | "unknown"

export type AwacyStatus =
  | "Supported"
  | "Running"
  | "Planned"
  | "Broken"
  | "Denied"

export type MacCompatRating =
  | "perfect"
  | "runs"
  | "menu"
  | "unplayable"
  | "na"
  | "unknown"

export type DashboardMacCompat = {
  native: MacCompatRating
  rosetta2: MacCompatRating
  crossover: MacCompatRating
  lastCheckedAt?: string
}

export type DashboardProfile = {
  steamid: string
  personaName: string
  avatarUrl: string
  profileUrl: string
  steamLevel?: number
  accountCreatedAt?: string
  countryCode?: string
  lastSyncedAt?: string
  wishlistLastSyncedAt?: string
  wishlistSyncError?: string
  anticheatLinkError?: string
  anticheatCatalog?: {
    awacyCount: number
    levvvelCount: number
    denuvoAntiTamperCount: number
    awacyLastSyncedAt?: string
    levvvelLastSyncedAt?: string
    denuvoAntiTamperLastSyncedAt?: string
    levvvelComplete?: boolean
    denuvoAntiTamperComplete?: boolean
    errorMessage?: string
  }
}

export type SteamDeckCompatibility =
  | "verified"
  | "playable"
  | "unsupported"
  | "unknown"

export type DashboardReleaseDate = {
  comingSoon: boolean
  date?: string
}

export type DashboardGameAchievements = {
  unlockedCount: number
  totalCount: number
  completionPercent: number
  hasAchievements: boolean
  lastCheckedAt?: string
}

export type DashboardGame = {
  appid: number
  name: string
  iconUrl?: string
  logoUrl?: string
  storeUrl?: string
  playtimeForeverMinutes: number
  playtime2WeeksMinutes: number
  lastSyncedAt?: string
  achievements?: DashboardGameAchievements
  hltb?: {
    hltbId?: string
    matchedName?: string
    mainStoryMinutes?: number
    mainExtraMinutes?: number
    completionistMinutes?: number
    allStylesMinutes?: number
    matchConfidence?: number
    sourceUrl?: string
    lastCheckedAt?: string
  }
  antiCheat?: {
    matchedName?: string
    status?: AwacyStatus | string
    anticheatNames?: string[]
    kernelLevel?: boolean
    denuvoAntiTamper?: boolean | null
    denuvoAntiCheat?: boolean | null
    denuvoConfidence?: string
    denuvoSource?: string
    denuvoCheckedAt?: string
    denuvoDisplay?: {
      kind: "detected" | "possible" | "unknown" | "confirmed_absent"
      label: string
      confidence: string | null
      source: string | null
      checkedAt: string | null
      tooltip: string
      variant: "default" | "secondary" | "outline" | "destructive"
    }
    nativeLinux?: boolean
    sourceUrl?: string
    levvvelSourceUrl?: string
    awacyDateChanged?: string
    matchConfidence?: string
    lastCheckedAt?: string
  }
  /** Community stats from SteamSpy; `positive` is undefined when SteamSpy has no data. */
  steamspy?: {
    positive?: number
    negative?: number
    /** Top tags only in the dashboard payload; the game dialog loads the full list. */
    tags?: string[]
    lastCheckedAt?: string
  }
  protondb?: {
    tier?: ProtonDbTier
    confidence?: string
    totalReports?: number
    sourceUrl?: string
    lastCheckedAt?: string
  }
  steamDetails?: {
    type?: string
    platforms?: {
      windows?: boolean
      mac?: boolean
      linux?: boolean
    }
    /** Only the store categories that name a VR device or mode. */
    vrCategories?: string[]
    genres?: unknown[]
    vrSupported?: boolean
    vrOnly?: boolean
    steamDeckCompatibility?: SteamDeckCompatibility
    releaseDate?: DashboardReleaseDate
    lastCheckedAt?: string
  }
  macosCompat?: DashboardMacCompat
}

/** Fields only the game dialog shows; served by /api/dashboard/[steamid]/game/[appid]. */
export type DashboardGameDetail = {
  hltb?: {
    imageUrl?: string
    platforms?: string[]
    reviewScore?: number
  }
  antiCheat?: {
    denuvoEvidence?: string
    notes?: string
    slug?: string
    levvvelAntiCheatNames?: string[]
    levvvelDeveloper?: string
    levvvelPublisher?: string
    levvvelMatchedName?: string
  }
  steamspy?: {
    owners?: string
    ccu?: number
    tags?: string[]
  }
  protondb?: {
    latestReportedAt?: string
  }
  steamDetails?: {
    categories?: unknown[]
  }
}

export type DashboardGameFull = DashboardGame & DashboardGameDetail

/** Epoch milliseconds of an ISO timestamp, or the original string when it does not round-trip. */
export type WireTime = number | string

/**
 * Wire form of an object: `Defaulted` keys are left out when they hold the usual
 * value and are `null` when the value is absent; `Timed` keys travel as WireTime.
 */
type WireFields<T, Defaulted extends keyof T, Timed extends keyof T> = Omit<
  T,
  Defaulted | Timed
> & { [K in Defaulted]?: T[K] | null } & { [K in Timed]?: WireTime }

type GamePart<K extends keyof DashboardGame> = NonNullable<DashboardGame[K]>

/**
 * What the server sends per game. Everything the client can rebuild (store and
 * image URLs, Denuvo display, completion percent, defaults) is left out;
 * `fromWireGame` in lib/dashboard/dashboard-wire.ts restores a DashboardGame.
 */
export type DashboardGameWire = {
  appid: number
  name: string
  iconHash?: string
  iconUrl?: string
  logoUrl?: string
  playtimeForeverMinutes?: number
  playtime2WeeksMinutes?: number
  lastSyncedAt?: WireTime
  achievements?: {
    unlockedCount?: number
    totalCount?: number
    hasAchievements?: boolean | null
    lastCheckedAt?: WireTime
  }
  hltb?: WireFields<GamePart<"hltb">, "matchedName" | "sourceUrl", "lastCheckedAt">
  antiCheat?: WireFields<
    Omit<GamePart<"antiCheat">, "denuvoDisplay">,
    | "status"
    | "kernelLevel"
    | "matchConfidence"
    | "denuvoSource"
    | "denuvoConfidence"
    | "sourceUrl"
    | "levvvelSourceUrl",
    "denuvoCheckedAt" | "awacyDateChanged" | "lastCheckedAt"
  >
  steamspy?: WireFields<GamePart<"steamspy">, never, "lastCheckedAt">
  protondb?: WireFields<GamePart<"protondb">, "sourceUrl", "lastCheckedAt">
  steamDetails?: WireFields<
    Omit<GamePart<"steamDetails">, "platforms" | "releaseDate">,
    "type",
    "lastCheckedAt"
  > & {
    platforms?: { windows?: boolean | null; mac?: boolean | null; linux?: boolean | null }
    releaseDate?: { comingSoon?: boolean; date?: string }
  }
  macosCompat?: {
    native?: MacCompatRating
    rosetta2?: MacCompatRating
    crossover?: MacCompatRating
    lastCheckedAt?: WireTime
  }
}

export type DashboardPayload = {
  profile: DashboardProfile
  games: DashboardGame[]
  wishlistGames: DashboardGame[]
  sourceHealth: SourceHealthEntry[]
}

export type DashboardPayloadWire = Omit<DashboardPayload, "games" | "wishlistGames"> & {
  games: DashboardGameWire[]
  wishlistGames: DashboardGameWire[]
}

export type SourceHealthEntry = {
  source: string
  status: string
  message: string | null
  started_at: string | null
  finished_at: string | null
}
