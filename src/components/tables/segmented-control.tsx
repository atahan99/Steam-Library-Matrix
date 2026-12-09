"use client"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type SegmentedControlProps<V extends string> = {
  /** Names the group for assistive tech. */
  label: string
  value: V
  options: readonly { value: V; label: string }[]
  onValueChange: (value: V) => void
  className?: string
}

/** One choice out of a few: the selected option is the filled, pressed button. */
export const SegmentedControl = <V extends string>({
  label,
  value,
  options,
  onValueChange,
  className,
}: SegmentedControlProps<V>) => (
  <div
    role="group"
    aria-label={label}
    className={cn(
      "inline-flex w-full flex-wrap gap-1 self-start rounded-lg border border-border bg-muted/50 p-1 sm:w-auto",
      className
    )}
  >
    {options.map((option) => (
      <Button
        key={option.value}
        type="button"
        size="sm"
        variant={value === option.value ? "default" : "ghost"}
        aria-pressed={value === option.value}
        className="flex-1 sm:flex-none"
        onClick={() => onValueChange(option.value)}
      >
        {option.label}
      </Button>
    ))}
  </div>
)
