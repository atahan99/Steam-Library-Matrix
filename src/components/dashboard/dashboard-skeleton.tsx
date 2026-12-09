import { Skeleton } from "@/components/ui/skeleton"

/** Page-area placeholder: title, stat cards, one large panel. */
export const DashboardContentSkeleton = () => (
  <div
    className="flex flex-col gap-4"
    role="status"
    aria-label="Loading dashboard"
  >
    <Skeleton className="h-8 w-40 motion-reduce:animate-none" />
    <Skeleton className="h-4 w-full max-w-md motion-reduce:animate-none" />
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} className="h-24 motion-reduce:animate-none" />
      ))}
    </div>
    <Skeleton className="h-96 motion-reduce:animate-none" />
  </div>
)

/** Whole-shell placeholder shown while the dashboard layout loads its data. */
export const DashboardShellSkeleton = () => (
  <div className="flex min-h-svh">
    <div
      className="hidden w-64 shrink-0 flex-col gap-2 border-r border-sidebar-border bg-sidebar p-4 md:flex"
      aria-hidden
    >
      <Skeleton className="mx-auto mb-6 size-8 motion-reduce:animate-none" />
      {Array.from({ length: 11 }, (_, i) => (
        <Skeleton key={i} className="h-8 motion-reduce:animate-none" />
      ))}
    </div>
    <main className="min-w-0 flex-1 p-4 md:p-6">
      <DashboardContentSkeleton />
    </main>
  </div>
)
