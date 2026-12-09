import type { Metadata } from "next"

// The page is a client component, so its title lives here.
export const metadata: Metadata = { title: "Data Status" }

export default function DataStatusLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
