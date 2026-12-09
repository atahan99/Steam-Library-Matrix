"use client"

import { useId, useState, type ReactNode } from "react"
import { SlidersHorizontal } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** Below `md` the filter controls sit behind a "Filters" button; from `md` up they are always shown. */
export const MobileFilters = ({ children }: { children: ReactNode }) => {
  const [open, setOpen] = useState(false)
  const id = useId()

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="lg"
        className="self-start md:hidden"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((prev) => !prev)}
      >
        <SlidersHorizontal aria-hidden />
        {open ? "Hide filters" : "Filters"}
      </Button>
      <div id={id} className={cn("md:block", open ? "block" : "hidden")}>
        {children}
      </div>
    </>
  )
}
