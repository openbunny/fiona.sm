import { existsSync, readFileSync } from "node:fs"
import { afterEach, describe, expect, it, vi } from "vitest"

import { fontFiles } from "@/lib/images/font-files"
import { loadOgFonts, ogFontFamily } from "@/lib/images/og-fonts"

afterEach(() => {
  vi.doUnmock("node:fs/promises")
  vi.resetModules()
})

describe("fontFiles", () => {
  it("resolves the Fontsource WOFF files for image rendering", () => {
    for (const file of Object.values(fontFiles)) {
      expect(file).toContain("@fontsource/")
      expect(file.endsWith(".woff")).toBe(true)
      expect(existsSync(file)).toBe(true)
    }
  })

  it("keeps app fonts self-hosted from the same packages", () => {
    const source = readFileSync("app/fonts.ts", "utf8")
    expect(source).toContain("next/font/local")
    expect(source).toContain("@fontsource/marcellus")
    expect(source).toContain("@fontsource/cormorant-garamond")
    expect(source).not.toContain("next/font/google")
  })
})

describe("loadOgFonts", () => {
  it("refuses font bytes that do not view an ArrayBuffer", async () => {
    vi.resetModules()
    vi.doMock("node:fs/promises", () => {
      const readFile = (): Promise<Uint8Array> =>
        Promise.resolve(new Uint8Array(new SharedArrayBuffer(8)))
      return { readFile, default: { readFile } }
    })

    const { loadOgFonts: loadShared } = await import("@/lib/images/og-fonts")

    await expect(loadShared()).rejects.toThrow(
      "Font bytes must view an ArrayBuffer"
    )
  })

  it("loads Marcellus 400 and Cormorant Garamond 400 from packages", async () => {
    const fonts = await loadOgFonts()
    expect(fonts).toEqual([
      {
        name: ogFontFamily.display,
        data: fonts[0]?.data,
        weight: 400,
        style: "normal",
      },
      {
        name: ogFontFamily.text,
        data: fonts[1]?.data,
        weight: 400,
        style: "normal",
      },
    ])
    expect(fonts[0]?.data.byteLength).toBeGreaterThan(1000)
    expect(fonts[1]?.data.byteLength).toBeGreaterThan(1000)
  })
})
