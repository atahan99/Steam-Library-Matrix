import type { Metadata } from "next"
import { AboutPageContent } from "@/components/about/about-page-content"

export const metadata: Metadata = {
  title: "About",
  description:
    "What Steam Library Matrix does, which data sources it uses, and how enrichment works.",
}

export default function DashboardAboutPage() {
  return <AboutPageContent embedded />
}
