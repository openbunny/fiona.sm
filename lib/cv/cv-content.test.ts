import { describe, expect, it } from "vitest"

import source from "@/cv/cv.json"
import { parseCv, periodLabel, telHref } from "@/lib/cv/cv-content"

describe("parseCv", () => {
  it("accepts cv/cv.json", () => {
    expect(parseCv(source)).toEqual(source)
  })

  it.each([
    ["an unknown field", { ...source, extra: "x" }],
    [
      "a month outside 01–12",
      {
        ...source,
        projects: {
          ...source.projects,
          entries: [
            { title: "t", dates: { start: "2024-13", end: null }, bullets: [] },
          ],
        },
      },
    ],
    [
      "a phone with letters",
      {
        ...source,
        contact: { ...source.contact, phone: "+46 call me" },
      },
    ],
  ])("refuses %s", (_, value) => {
    expect(() => parseCv(value)).toThrow()
  })
})

describe("periodLabel", () => {
  it.each([
    [{ start: "2023-04", end: "2026-10" }, "Apr 2023 – Oct 2026"],
    [{ start: "2022-03", end: null }, "Mar 2022 – Present"],
    [{ label: "2025 – Present" }, "2025 – Present"],
  ])("labels %j as %s", (dates, label) => {
    expect(periodLabel(dates)).toBe(label)
  })
})

describe("telHref", () => {
  it("drops the spaces and hyphens of the displayed number", () => {
    expect(telHref("+46 76-966 28 03")).toBe("tel:+46769662803")
  })
})
