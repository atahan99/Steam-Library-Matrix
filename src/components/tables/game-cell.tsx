import Image from "next/image"
import Link from "next/link"
import { Gamepad2 } from "lucide-react"
import { getSteamStoreUrl } from "@/lib/utils/steam-url"
import { cn } from "@/lib/utils"

type GameCellProps = {
  appid: number
  name: string
  iconUrl?: string
  storeUrl?: string
  className?: string
  onOpenDetail?: (appid: number) => void
}

/** Fixed 32px tile; the gamepad stays underneath as the placeholder until the Steam icon loads. */
export const GameThumb = ({ iconUrl }: { iconUrl?: string }) => (
  <span className="relative flex size-8 shrink-0 items-center justify-center overflow-hidden rounded bg-muted ring-1 ring-inset ring-foreground/10">
    <Gamepad2 className="size-4 text-muted-foreground/70" aria-hidden />
    {iconUrl ? (
      <Image
        src={iconUrl}
        alt=""
        width={32}
        height={32}
        className="absolute inset-0 size-8 object-cover"
        unoptimized
      />
    ) : null}
  </span>
)

export const GameCell = ({
  appid,
  name,
  iconUrl,
  storeUrl,
  className,
  onOpenDetail,
}: GameCellProps) => {
  const href = storeUrl ?? getSteamStoreUrl(appid)

  const handleOpenDetail = () => {
    onOpenDetail?.(appid)
  }

  return (
    <div className={cn("flex min-w-0 items-start gap-3", className)}>
      {onOpenDetail ? (
        // Mouse shortcut only: the name button next to it is the one keyboard and screen-reader target.
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          onClick={handleOpenDetail}
          className="shrink-0 rounded transition-opacity hover:opacity-90"
        >
          <GameThumb iconUrl={iconUrl} />
        </button>
      ) : (
        <GameThumb iconUrl={iconUrl} />
      )}
      <div className="min-w-0 flex-1">
        {onOpenDetail ? (
          <button
            type="button"
            onClick={handleOpenDetail}
            className="link-game w-fit max-w-full text-left text-foreground whitespace-normal break-words"
            aria-label={`View details for ${name}`}
          >
            {name}
          </button>
        ) : (
          <Link
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="link-game w-fit max-w-full text-foreground whitespace-normal break-words"
          >
            {name}
          </Link>
        )}
      </div>
    </div>
  )
}
