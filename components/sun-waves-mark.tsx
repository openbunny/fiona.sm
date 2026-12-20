import type { ReactElement } from "react"

import { headerMark, rayPath, wavePath } from "@/lib/images/mark"

const { box, sun, stroke } = headerMark

export function SunWavesMark({
  className,
}: {
  readonly className?: string
}): ReactElement {
  return (
    <svg
      className={className}
      viewBox={box.join(" ")}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g fill="none" stroke="var(--ink-mid)" strokeLinecap="round">
        <circle cx={sun.cx} cy={sun.cy} r={sun.r} strokeWidth={stroke.sun} />
        <path d={rayPath(headerMark)} strokeWidth={stroke.rays} />
        {headerMark.waves.map((wave) => (
          <path key={wave.y} d={wavePath(wave)} strokeWidth={stroke.wave} />
        ))}
      </g>
    </svg>
  )
}
