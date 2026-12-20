import { mkdir, rm, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"

import { format, resolveConfig } from "prettier"

import { contentUrl } from "@/lib/images/content-name"
import { pngsToIco } from "@/lib/images/ico-encode"
import {
  appleSize,
  icoPath,
  iconUrlsModule,
  ink,
  maskableSize,
  paper,
} from "@/lib/images/icon-files"
import { iconUrls } from "@/lib/images/icon-urls"
import { iconMark, markSvg } from "@/lib/images/mark"
import { svgToPng } from "@/lib/images/svg-png"
import { site } from "@/lib/site/site"

const utf8 = new TextEncoder()

const fine = 0.8

function mark(inset: number, weight: number, title?: string): string {
  return `${markSvg(iconMark, { ink, ground: paper, inset, weight, title })}\n`
}

const safariMask = `${markSvg(iconMark, { ink: "#000", ground: undefined, inset: 0, weight: 1, title: undefined })}\n`

async function write(rel: string, bytes: Uint8Array): Promise<void> {
  await mkdir(dirname(rel), { recursive: true })
  await writeFile(rel, bytes)
  process.stdout.write(`${rel}\n`)
}

const master = mark(0.08, fine)
const maskable = mark(0.14, fine)

const icons = {
  svg: { extension: "svg", bytes: utf8.encode(mark(0, 1, site.name)) },
  safari: { extension: "svg", bytes: utf8.encode(safariMask) },
  apple: {
    extension: "png",
    bytes: await svgToPng(mark(0.1, fine), appleSize),
  },
  png192: { extension: "png", bytes: await svgToPng(master, 192) },
  png512: { extension: "png", bytes: await svgToPng(master, 512) },
  maskable192: { extension: "png", bytes: await svgToPng(maskable, 192) },
  maskable512: {
    extension: "png",
    bytes: await svgToPng(maskable, maskableSize),
  },
} as const

const urls: Record<string, string> = {}
for (const [key, { extension, bytes }] of Object.entries(icons)) {
  const url = contentUrl(bytes, extension)
  urls[key] = url
  await write(join("public", url), bytes)
}
const current = new Set(Object.values(urls))
for (const url of Object.values(iconUrls)) {
  if (!current.has(url)) {
    await rm(join("public", url), { force: true })
  }
}

const icoPngs = await Promise.all(
  [16, 32, 48].map(async (size) => ({
    size,
    png: await svgToPng(mark(0, 1), size),
  }))
)
await write(icoPath, pngsToIco(icoPngs))

const source = `export const iconUrls = ${JSON.stringify(urls)} as const\n`
await writeFile(
  iconUrlsModule,
  await format(source, {
    ...(await resolveConfig(iconUrlsModule)),
    filepath: iconUrlsModule,
  })
)
process.stdout.write(`${iconUrlsModule}\n`)
