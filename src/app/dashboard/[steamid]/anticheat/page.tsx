import type { Metadata } from "next"
import { AntiCheatSummary } from "@/components/dashboard/anticheat-summary"
import { PageIntro } from "@/components/dashboard/page-intro"
import { AntiCheatTable } from "@/components/tables/anticheat-table"
import { dashboardPageIntros } from "@/content/dashboard-pages"
import { isLevvvelEnabled } from "@/lib/anticheat/levvvel-enabled"

export const metadata: Metadata = { title: "Anti-Cheat" }

export default function AntiCheatPage() {
  const levvvelEnabled = isLevvvelEnabled()
  return (
    <div className="flex flex-col gap-6">
      <PageIntro
        title="Anti-Cheat"
        description={dashboardPageIntros.anticheat}
      />
      <AntiCheatSummary levvvelEnabled={levvvelEnabled} />
      <AntiCheatTable levvvelEnabled={levvvelEnabled} />
    </div>
  )
}
