import type { Metadata } from "next"
import { PageIntro } from "@/components/dashboard/page-intro"
import { ProtonDbDashboard } from "@/components/dashboard/protondb-dashboard"
import { dashboardPageIntros } from "@/content/dashboard-pages"

export const metadata: Metadata = { title: "ProtonDB" }

export default function ProtonDbPage() {
  return (
    <div className="flex flex-col gap-4">
      <PageIntro
        title="ProtonDB"
        description={dashboardPageIntros.protondb}
      />
      <ProtonDbDashboard />
    </div>
  )
}
