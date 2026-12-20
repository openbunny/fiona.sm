export interface Wave {
  readonly x: number
  readonly y: number
  readonly span: number
  readonly rise: number
  readonly count: number
}

interface MarkGeometry {
  readonly box: readonly [number, number, number, number]
  readonly sun: { readonly cx: number; readonly cy: number; readonly r: number }
  readonly rays: { readonly from: number; readonly to: number }
  readonly waves: readonly Wave[]
  readonly stroke: {
    readonly sun: number
    readonly rays: number
    readonly wave: number
  }
}

export const headerMark: MarkGeometry = {
  box: [0, 0, 44, 34],
  sun: { cx: 22, cy: 11, r: 4.2 },
  rays: { from: 6.6, to: 9.2 },
  waves: [
    { x: 5, y: 24, span: 8.5, rise: 2.6, count: 4 },
    { x: 5, y: 30, span: 8.5, rise: 2.6, count: 4 },
  ],
  stroke: { sun: 0.9, rays: 0.8, wave: 1 },
}

export const iconMark: MarkGeometry = {
  box: [0, 0, 32, 32],
  sun: { cx: 16, cy: 12.5, r: 4.6 },
  rays: { from: 7.4, to: 10 },
  waves: [
    { x: 3, y: 24.5, span: 6.5, rise: 2.2, count: 4 },
    { x: 3, y: 29.8, span: 6.5, rise: 2.2, count: 4 },
  ],
  stroke: { sun: 2, rays: 1.9, wave: 2.1 },
}

const num = (x: number) => String(Number(x.toFixed(2)))

export function rayPath({ sun, rays }: MarkGeometry): string {
  return Array.from({ length: 8 }, (_, k) => {
    const [c, s] = [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)]
    const at = (d: number) => `${num(sun.cx + d * c)} ${num(sun.cy + d * s)}`
    return `M ${at(rays.from)} L ${at(rays.to)}`
  }).join(" ")
}

export function wavePath(wave: Wave): string {
  const half = num(wave.span / 2)
  const segments = Array.from(
    { length: wave.count },
    (_, k) =>
      `q ${half} ${num(k % 2 === 0 ? -wave.rise : wave.rise)} ${num(wave.span)} 0`
  )
  return [`M ${num(wave.x)} ${num(wave.y)}`, ...segments].join(" ")
}

export function markSvg(
  mark: MarkGeometry,
  {
    ink,
    ground,
    inset,
    weight,
    title,
  }: {
    readonly ink: string
    readonly ground: string | undefined
    readonly inset: number
    readonly weight: number
    readonly title: string | undefined
  }
): string {
  const [x, y, w, h] = mark.box
  const side = Math.max(w, h) / (1 - 2 * inset)
  const box = [x + w / 2 - side / 2, y + h / 2 - side / 2, side, side].map(num)
  const [bx, by] = box
  const named = title === undefined ? "" : ` role="img" aria-labelledby="t"`
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(" ")}"${named}>`,
    ...(title === undefined ? [] : [`<title id="t">${title}</title>`]),
    ...(ground === undefined
      ? []
      : [
          `<rect x="${String(bx)}" y="${String(by)}" width="${num(side)}" height="${num(side)}" fill="${ground}"/>`,
        ]),
    `<g fill="none" stroke="${ink}" stroke-linecap="round">`,
    `<circle cx="${num(mark.sun.cx)}" cy="${num(mark.sun.cy)}" r="${num(mark.sun.r)}" stroke-width="${num(mark.stroke.sun * weight)}"/>`,
    `<path d="${rayPath(mark)}" stroke-width="${num(mark.stroke.rays * weight)}"/>`,
    ...mark.waves.map(
      (wave) =>
        `<path d="${wavePath(wave)}" stroke-width="${num(mark.stroke.wave * weight)}"/>`
    ),
    `</g>`,
    `</svg>`,
  ].join("\n")
}
