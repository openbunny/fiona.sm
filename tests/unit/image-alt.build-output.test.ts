import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { requireBuildOutput } from "@/tests/support/build-output"

const builtApp = ".next/server/app"

const imageTag = /<img\b[^>]*>/g
const altAttribute = /\salt=(?:"[^"]*"|'[^']*')/

describe("every rendered image states an alt", () => {
  const found = readdirSync(requireBuildOutput(builtApp), {
    recursive: true,
    encoding: "utf8",
  })
    .filter((name) => name.endsWith(".html"))
    .map((name) => join(builtApp, name))
    .map((page) => ({
      page,
      images: readFileSync(page, "utf8").match(imageTag) ?? [],
    }))

  it("reads a build that contains pages and images, so a pass means something", () => {
    expect(found.length, "no built page was found").toBeGreaterThan(0)
    expect(
      found.reduce((total, entry) => total + entry.images.length, 0),
      "no rendered image was found, so the check below would pass having inspected nothing"
    ).toBeGreaterThan(0)
  })

  it.each(found.filter((entry) => entry.images.length > 0))(
    "states an alt on every image in $page",
    ({ page, images }) => {
      const missing = images.filter((tag) => !altAttribute.test(tag))

      expect(
        missing,
        `${page} renders an image with no alt attribute. Decorative artwork takes alt="" beside aria-hidden; anything a reader needs takes a description.`
      ).toEqual([])
    }
  )
})
