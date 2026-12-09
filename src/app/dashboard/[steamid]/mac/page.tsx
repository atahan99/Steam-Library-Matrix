import type { Metadata } from "next"
import { PageIntro } from "@/components/dashboard/page-intro"
import { MacTable } from "@/components/tables/mac-table"
import { dashboardPageIntros } from "@/content/dashboard-pages"

export const metadata: Metadata = { title: "Mac Support" }

export default function MacSupportPage() {
  return (
    <div className="flex flex-col gap-4">
      <PageIntro
        title="Mac Support"
        description={dashboardPageIntros.mac}
      />
      <MacTable />
    </div>
  )
}
