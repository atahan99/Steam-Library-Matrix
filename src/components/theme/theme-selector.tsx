"use client"

import { Palette } from "lucide-react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { SidebarMenuItem, useSidebar } from "@/components/ui/sidebar"
import { useAppTheme } from "@/components/theme/theme-provider"
import { THEMES, type ThemeId } from "@/lib/theme/themes"

// The generated CSS scopes each theme's tokens to [data-theme-preview], so the swatch
// needs no inline colours: background, primary and a chart colour of that theme.
const ThemeSwatch = ({ id }: { id: ThemeId }) => (
  <span
    data-theme-preview={id}
    className="inline-flex h-3.5 w-7 shrink-0 overflow-hidden rounded-sm ring-1 ring-foreground/25"
    aria-hidden
  >
    <span className="h-full flex-1 bg-background" />
    <span className="h-full flex-1 bg-primary" />
    <span className="h-full flex-1 bg-chart-2" />
  </span>
)

export const ThemeSelector = () => {
  const { themeId, theme, setThemeId } = useAppTheme()
  const { state } = useSidebar()
  const collapsed = state === "collapsed"

  const handleValueChange = (value: unknown) => {
    if (typeof value !== "string") return
    setThemeId(value as ThemeId)
  }

  if (collapsed) {
    return (
      <SidebarMenuItem>
        <Select value={themeId} onValueChange={handleValueChange}>
          <SelectTrigger
            size="sm"
            aria-label="Theme"
            className="h-8 w-full border-sidebar-border bg-sidebar-accent/30 px-2"
          >
            <Palette className="size-4 shrink-0" />
          </SelectTrigger>
          <SelectContent align="start" side="right">
            {THEMES.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                <span className="flex items-center gap-2">
                  <ThemeSwatch id={t.id} />
                  <span>{t.label}</span>
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </SidebarMenuItem>
    )
  }

  return (
    <SidebarMenuItem className="flex flex-col gap-1.5 px-0 py-1">
      <span className="px-2 text-xs text-muted-foreground">Theme</span>
      <Select value={themeId} onValueChange={handleValueChange}>
        <SelectTrigger
          size="sm"
          aria-label="Select theme"
          className="h-8 w-full border-sidebar-border bg-sidebar-accent/30"
        >
          <SelectValue>
            <span className="flex items-center gap-2">
              <ThemeSwatch id={theme.id} />
              <span>{theme.label}</span>
            </span>
          </SelectValue>
        </SelectTrigger>
        <SelectContent align="start" className="max-h-[min(20rem,70dvh)]">
          {THEMES.map((t) => (
            <SelectItem key={t.id} value={t.id}>
              <span className="flex items-center gap-2">
                <ThemeSwatch id={t.id} />
                <span>{t.label}</span>
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </SidebarMenuItem>
  )
}
