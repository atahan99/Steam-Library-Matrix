import { ImageResponse } from "next/og"
import { APP_NAME } from "@/lib/brand"

export const alt = APP_NAME
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

// Static card: the library-spines mark from icon.svg next to the product name.
export default function OpenGraphImage() {
  const spine = (height: number, color: string) => (
    <div
      style={{
        width: 44,
        height,
        borderRadius: 12,
        background: color,
      }}
    />
  )

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 96,
          background: "#1e1b2e",
          color: "#e6e4f2",
        }}
      >
        <div style={{ display: "flex", alignItems: "flex-end", gap: 16 }}>
          {spine(150, "#7dd3fc")}
          {spine(180, "#a5b4fc")}
          {spine(130, "#c4b5fd")}
          {spine(160, "#e879f9")}
        </div>
        <div style={{ marginTop: 48, fontSize: 84, fontWeight: 700 }}>
          {APP_NAME}
        </div>
        <div style={{ marginTop: 16, fontSize: 36, color: "#a7a3c2" }}>
          Your Steam library with compatibility and completion data
        </div>
      </div>
    ),
    size
  )
}
