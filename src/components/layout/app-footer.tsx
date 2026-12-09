import { APP_NAME } from "@/lib/brand"
import { cn } from "@/lib/utils"

type AppFooterProps = {
  className?: string
}

export const AppFooter = ({ className }: AppFooterProps) => {
  const year = new Date().getFullYear()

  return (
    <footer
      role="contentinfo"
      className={cn(
        // Centred on the standalone pages; inside the dashboard it lines up with the page content.
        "flex items-center justify-center gap-1 px-4 py-4 text-xs text-muted-foreground md:px-6 [[data-slot=sidebar-inset]_&]:justify-start",
        className
      )}
    >
      {APP_NAME} © {year}
    </footer>
  )
}
