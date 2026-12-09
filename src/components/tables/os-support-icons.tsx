"use client"

import { PlatformIcon, platformAriaLabel } from "@/components/icons/platform-icon"
import { cn } from "@/lib/utils"
import {
  hasPlatformData,
  isLinuxSupported,
  isMacSupported,
  isWindowsSupported,
} from "@/lib/utils/platform-support"
import type { DashboardGame } from "@/types/dashboard"

const OsIconCell = ({
  platform,
  supported,
}: {
  platform: "windows" | "linux" | "mac"
  supported: boolean
}) => (
  <span
    role="img"
    className={cn("inline-flex shrink-0", !supported && "opacity-35 grayscale")}
    title={platformAriaLabel(platform, supported)}
    aria-label={platformAriaLabel(platform, supported)}
  >
    <PlatformIcon platform={platform} className="size-4" />
  </span>
)

export const OsSupportIcons = ({ game }: { game: DashboardGame }) => {
  // Greyed icons mean "not supported", so a game with no store data yet gets words.
  if (!hasPlatformData(game)) {
    return (
      <span
        className="text-xs whitespace-nowrap text-muted-foreground"
        title="Steam store details have not been fetched for this game yet"
      >
        Not synced yet
      </span>
    )
  }

  return (
    <div className="flex w-max items-center gap-1.5" role="group" aria-label="Operating system support">
      <OsIconCell platform="windows" supported={isWindowsSupported(game)} />
      <OsIconCell platform="linux" supported={isLinuxSupported(game)} />
      <OsIconCell platform="mac" supported={isMacSupported(game)} />
    </div>
  )
}
