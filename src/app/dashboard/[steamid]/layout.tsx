import type { Metadata } from "next"
import { notFound } from "next/navigation"
import Link from "next/link"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { fetchDashboardWirePayload } from "@/lib/db/dashboard"
import { isDbConfiguredAtRuntime } from "@/lib/db/client"
import { getErrorMessage } from "@/lib/utils/get-error-message"
import { parseSteamId } from "@/lib/steam/validate-steamid"
import { SteamProfileForm } from "@/components/landing/steam-profile-form"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

export default async function DashboardLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ steamid: string }>
}) {
  const parsed = parseSteamId((await params).steamid)
  if (!parsed.ok) notFound()
  const { steamid } = parsed

  if (!(await isDbConfiguredAtRuntime())) {
    return (
      <main className="mx-auto max-w-lg p-8">
        <Alert variant="destructive">
          <AlertTitle>Database not configured</AlertTitle>
          <AlertDescription>
            Set DATABASE_URL=file:./data/matrix.db in .env, then run pnpm db:migrate.
          </AlertDescription>
        </Alert>
      </main>
    )
  }

  let data
  try {
    data = await fetchDashboardWirePayload(steamid)
  } catch (error) {
    console.error(`[dashboard] failed to load ${steamid}:`, error)
    const message =
      process.env.NODE_ENV === "production"
        ? "Something went wrong while loading this dashboard. Check the server log for details."
        : getErrorMessage(error)
    return (
      <main className="mx-auto flex max-w-lg flex-col gap-4 p-8">
        <Alert variant="destructive">
          <AlertTitle>Could not load dashboard</AlertTitle>
          <AlertDescription>{message}</AlertDescription>
        </Alert>
        <p className="text-sm text-muted-foreground">
          If you recently updated the app, run pnpm db:migrate, then try again.
        </p>
        <Link
          href="/"
          className="inline-flex h-8 items-center justify-center rounded-lg border border-border bg-background px-3 text-sm font-medium hover:bg-muted"
        >
          Back to import
        </Link>
      </main>
    )
  }

  if (!data) {
    return (
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto flex min-h-svh max-w-lg flex-col justify-center gap-6 p-8"
      >
        <div className="flex flex-col gap-3 text-center">
          <h1 className="text-3xl font-semibold tracking-tight">Not imported yet</h1>
          <p className="text-muted-foreground">
            Steam profile {steamid} has no dashboard here yet. Import it below to
            build one.
          </p>
        </div>
        <SteamProfileForm />
      </main>
    )
  }

  return (
    <DashboardShell steamid={steamid} data={data}>
      {children}
    </DashboardShell>
  )
}
