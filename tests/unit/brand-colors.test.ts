import { readFileSync } from "node:fs"

import { describe, expect, it } from "vitest"

import { brandColors } from "@/lib/site/brand-colors"

const css = readFileSync("app/globals.css", "utf8")

const declared = (name: string): string | undefined =>
  new RegExp(`--${name}:\\s*(#[0-9a-f]{6});`, "u").exec(css)?.[1]

const kebab = (key: string): string =>
  key.replaceAll(/[A-Z]/gu, (letter) => `-${letter.toLowerCase()}`)

describe("brandColors", () => {
  it.each(Object.entries(brandColors))(
    "matches app/globals.css for %s",
    (key, value) => {
      expect(declared(kebab(key))).toBe(value.toLowerCase())
    }
  )
})
