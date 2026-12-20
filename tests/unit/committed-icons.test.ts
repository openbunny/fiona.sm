import { existsSync, readFileSync } from "node:fs"

import sharp from "sharp"
import { describe, expect, it } from "vitest"

import { icoPath, ink, paper } from "@/lib/images/icon-files"
import { iconUrls } from "@/lib/images/icon-urls"
import { site } from "@/lib/site/site"

async function firstPixel(
  bytes: Uint8Array
): Promise<Readonly<{ r: number; g: number; b: number; a: number }>> {
  const { data } = await sharp(bytes)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const r = data[0]
  const g = data[1]
  const b = data[2]
  const a = data[3]
  if (
    r === undefined ||
    g === undefined ||
    b === undefined ||
    a === undefined
  ) {
    throw new Error("PNG is missing RGBA")
  }

  return { r, g, b, a }
}

async function pixelAt(
  bytes: Uint8Array,
  fractionX: number,
  fractionY: number
): Promise<Readonly<{ r: number; g: number; b: number; a: number }>> {
  const { data, info } = await sharp(bytes)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const px = Math.floor(info.width * fractionX)
  const py = Math.floor(info.height * fractionY)
  const offset = (py * info.width + px) * 4
  const [r, g, b, a] = data.slice(offset, offset + 4)
  if (
    r === undefined ||
    g === undefined ||
    b === undefined ||
    a === undefined
  ) {
    throw new Error("PNG is missing RGBA")
  }

  return { r, g, b, a }
}

const paperRgb = {
  r: Number.parseInt(paper.slice(1, 3), 16),
  g: Number.parseInt(paper.slice(3, 5), 16),
  b: Number.parseInt(paper.slice(5, 7), 16),
  a: 255,
}

describe("committed icons", () => {
  it("keeps svg, ico, apple, manifest, maskable, and safari files", () => {
    for (const path of [
      icoPath,
      ...Object.values(iconUrls).map((url) => `public${url}`),
    ]) {
      expect({ path, exists: existsSync(path) }).toEqual({
        path,
        exists: true,
      })
    }
  })

  it("stores the sun-waves mark, not a live font, in the svg favicon", () => {
    const svg = readFileSync(`public${iconUrls.svg}`, "utf8")
    expect(svg).toContain("<circle ")
    expect(svg).toContain("<path ")
    expect(svg).not.toContain("font-family")
    expect(svg).not.toContain("<text")
    expect(svg).toContain("<rect")
    expect(svg).toContain(`fill="${paper}"`)
    expect(svg).toContain(`stroke="${ink}"`)
    expect(svg).toContain(`<title id="t">${site.name}</title>`)
  })

  it("stores apple and manifest pngs at the required sizes", async () => {
    const apple = await sharp(
      readFileSync(`public${iconUrls.apple}`)
    ).metadata()
    const png192 = await sharp(
      readFileSync(`public${iconUrls.png192}`)
    ).metadata()
    const png512 = await sharp(
      readFileSync(`public${iconUrls.png512}`)
    ).metadata()
    expect(apple.width).toBe(180)
    expect(png192.width).toBe(192)
    expect(png512.width).toBe(512)
  })

  it("keeps square-cornered pngs opaque paper from the corner to the field", async () => {
    for (const path of [
      `public${iconUrls.apple}`,
      `public${iconUrls.png192}`,
      `public${iconUrls.png512}`,
    ]) {
      const bytes = readFileSync(path)
      expect(await firstPixel(bytes)).toEqual(paperRgb)
      expect(await pixelAt(bytes, 0.1, 0.1)).toEqual(paperRgb)
      expect(await pixelAt(bytes, 0.05, 0.5)).toEqual(paperRgb)
    }
  })

  it("keeps maskable pngs full-bleed opaque paper", async () => {
    for (const path of [
      `public${iconUrls.maskable192}`,
      `public${iconUrls.maskable512}`,
    ]) {
      const bytes = readFileSync(path)
      expect(await firstPixel(bytes)).toEqual(paperRgb)
      expect(await pixelAt(bytes, 0.1, 0.1)).toEqual(paperRgb)
      expect(await pixelAt(bytes, 0.05, 0.5)).toEqual(paperRgb)
    }
  })

  it("keeps the safari mask icon a silhouette without a paper card", () => {
    const safari = readFileSync(`public${iconUrls.safari}`, "utf8")
    expect(safari).toContain("<path ")
    expect(safari).not.toContain("<rect")
    expect(safari).toContain('stroke="#000"')
    expect(safari).not.toContain(paper)
  })
})
