"use client"

import { useEffect } from "react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

export default function DashboardPageError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error("[dashboard/error]", error)
  }, [error])

  return (
    <div className="flex max-w-lg flex-col items-start gap-4">
      <Alert variant="destructive">
        <AlertTitle>This page could not be shown</AlertTitle>
        <AlertDescription>
          Something broke while drawing this page. Your library data is not
          affected. Try again, or pick another section from the sidebar.
        </AlertDescription>
      </Alert>
      <Button variant="outline" onClick={reset}>
        Try again
      </Button>
    </div>
  )
}
