import type { ReactElement } from "react"

const rays = [
  "M 180 14 L 180 6",
  "M 180 50 L 180 58",
  "M 198 32 L 206 32",
  "M 162 32 L 154 32",
  "M 192.73 19.27 L 198.38 13.62",
  "M 192.73 44.73 L 198.38 50.38",
  "M 167.27 44.73 L 161.62 50.38",
  "M 167.27 19.27 L 161.62 13.62",
]

const waves = [
  {
    width: 1.4,
    d: "M 16 72 q 20.5 -13 41 0 q 20.5 13 41 0 q 20.5 -13 41 0 q 20.5 13 41 0 q 20.5 -13 41 0 q 20.5 13 41 0 q 20.5 -13 41 0 q 20.5 13 41 0",
  },
  {
    width: 1.2,
    d: "M 15 88 q 16.5 11 33 0 q 16.5 -11 33 0 q 16.5 11 33 0 q 16.5 -11 33 0 q 16.5 11 33 0 q 16.5 -11 33 0 q 16.5 11 33 0 q 16.5 -11 33 0 q 16.5 11 33 0 q 16.5 -11 33 0",
  },
  {
    width: 1,
    d: "M 18 102 q 18 -9 36 0 q 18 9 36 0 q 18 -9 36 0 q 18 9 36 0 q 18 -9 36 0 q 18 9 36 0 q 18 -9 36 0 q 18 9 36 0 q 18 -9 36 0",
  },
  {
    width: 0.8,
    d: "M 16 115 q 20.5 7 41 0 q 20.5 -7 41 0 q 20.5 7 41 0 q 20.5 -7 41 0 q 20.5 7 41 0 q 20.5 -7 41 0 q 20.5 7 41 0 q 20.5 -7 41 0",
  },
]

export function Seascape({
  className,
}: {
  readonly className?: string
}): ReactElement {
  return (
    <svg
      className={className}
      viewBox="0 0 360 130"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g
        className="fig-fade"
        fill="none"
        stroke="var(--ink-mid)"
        strokeLinecap="round"
      >
        <circle cx="180" cy="32" r="13" strokeWidth="1.2" />
        <path d={rays.join(" ")} strokeWidth="1" />
      </g>
      <g fill="none" stroke="var(--ink-mid)" strokeLinecap="round">
        {waves.map(({ width, d }, index) => (
          <path
            key={d}
            d={d}
            pathLength={1}
            strokeWidth={width}
            className={index % 2 === 0 ? "fig-draw" : "fig-draw fig-draw-late"}
          />
        ))}
      </g>
    </svg>
  )
}
