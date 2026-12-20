import { ImageResponse } from "next/og"

import { headerMark, rayPath, wavePath } from "@/lib/images/mark"
import { loadOgFonts, ogFontFamily } from "@/lib/images/og-fonts"
import { brandColors } from "@/lib/site/brand-colors"

export const ogSize = { width: 1200, height: 630 } as const
export const ogContentType = "image/png"

const { box, sun, stroke } = headerMark
const markScale = 6
const markWeight = 1.4

export async function ogCard({
  title,
  note,
}: {
  readonly title: string
  readonly note?: string | undefined
}): Promise<ImageResponse> {
  const fonts = await loadOgFonts()

  return new ImageResponse(
    <div
      style={{
        background: brandColors.paper,
        color: brandColors.inkDeep,
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: ogFontFamily.display,
      }}
    >
      <svg
        width={box[2] * markScale}
        height={box[3] * markScale}
        viewBox={box.join(" ")}
        style={{ marginBottom: 56 }}
      >
        <g fill="none" stroke={brandColors.inkMid} strokeLinecap="round">
          <circle
            cx={sun.cx}
            cy={sun.cy}
            r={sun.r}
            strokeWidth={stroke.sun * markWeight}
          />
          <path
            d={rayPath(headerMark)}
            strokeWidth={stroke.rays * markWeight}
          />
          {headerMark.waves.map((wave) => (
            <path
              key={wave.y}
              d={wavePath(wave)}
              strokeWidth={stroke.wave * markWeight}
            />
          ))}
        </g>
      </svg>
      <span
        style={{
          fontSize: 52,
          lineHeight: 1.3,
          letterSpacing: "0.16em",
          maxWidth: 1060,
          textAlign: "center",
          textTransform: "uppercase",
          textWrap: "balance",
        }}
      >
        {title}
      </span>
      {note === undefined ? null : (
        <span
          style={{
            fontSize: 32,
            lineHeight: 1,
            marginTop: 32,
            color: brandColors.inkMid,
            fontFamily: ogFontFamily.text,
          }}
        >
          {note}
        </span>
      )}
    </div>,
    { ...ogSize, fonts }
  )
}
