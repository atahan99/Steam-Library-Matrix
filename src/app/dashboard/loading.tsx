import { DashboardShellSkeleton } from "@/components/dashboard/dashboard-skeleton"

// Sits above the [steamid] layout, so it covers that layout's data fetch.
export default function DashboardLoading() {
  return <DashboardShellSkeleton />
}
