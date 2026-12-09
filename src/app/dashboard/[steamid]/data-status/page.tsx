import { DataStatusContent } from "@/components/dashboard/data-status/data-status-content"
import { isLevvvelEnabled } from "@/lib/anticheat/levvvel-enabled"

export default function DataStatusPage() {
  return <DataStatusContent levvvelEnabled={isLevvvelEnabled()} />
}
