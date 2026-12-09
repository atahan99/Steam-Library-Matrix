"use client"

import { SegmentedControl } from "@/components/tables/segmented-control"

export type PlayedFilterValue = "all" | "played" | "never"

const PLAYED_FILTER_OPTIONS: { value: PlayedFilterValue; label: string }[] = [
  { value: "all", label: "All" },
  { value: "played", label: "Played" },
  { value: "never", label: "Never played" },
]

type PlayedFilterProps = {
  value: PlayedFilterValue
  onValueChange: (value: PlayedFilterValue) => void
}

export const PlayedFilter = ({ value, onValueChange }: PlayedFilterProps) => (
  <SegmentedControl
    label="Play state"
    value={value}
    options={PLAYED_FILTER_OPTIONS}
    onValueChange={onValueChange}
  />
)
