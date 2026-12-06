import { describe, expect, it } from "vitest"

import { createCitationCollector } from "./citation-collector"

describe("createCitationCollector", () => {
  it("numbers by first appearance and counts each occurrence", () => {
    const collector = createCitationCollector()

    expect(collector.cite(["b"])).toEqual([
      { id: "b", number: 1, occurrence: 1 },
    ])
    expect(collector.cite(["a", "b"])).toEqual([
      { id: "a", number: 2, occurrence: 1 },
      { id: "b", number: 1, occurrence: 2 },
    ])
    const cited = collector.close()
    expect(cited.order).toEqual(["b", "a"])
    expect(cited.numberOf("a")).toBe(2)
    expect(cited.occurrenceCount("b")).toBe(2)
    expect(cited.occurrenceCount("c")).toBe(0)
    expect(() => cited.numberOf("c")).toThrow(/never cites "c"/u)
  })

  it("refuses a citation made after the bibliography was collected", () => {
    const collector = createCitationCollector()
    collector.cite(["a"])
    collector.close()

    expect(() => collector.cite(["a"])).toThrow(/after the bibliography/u)
  })

  it("refuses an empty group and a group that repeats an id", () => {
    const collector = createCitationCollector()

    expect(() => collector.cite([])).toThrow(/at least one/u)
    expect(() => collector.cite(["a", "a"])).toThrow(/repeats a/u)
  })

  it("reproduces a pinned numbering and lists the bibliography in that order", () => {
    const collector = createCitationCollector(["c", "a", "b"])
    collector.cite(["a"])
    collector.cite(["b", "c"])
    collector.cite(["a"])
    const cited = collector.close()

    expect(cited.order).toEqual(["c", "a", "b"])
    expect(["a", "b", "c"].map((id) => cited.numberOf(id))).toEqual([2, 3, 1])
    expect(cited.occurrenceCount("a")).toBe(2)
  })

  it("refuses a pinned numbering that omits a cited id or lists one never cited", () => {
    expect(() => createCitationCollector(["a"]).cite(["b"])).toThrow(
      /pinned citation numbering omits/u
    )
    const collector = createCitationCollector(["a", "b"])
    collector.cite(["a"])
    expect(() => collector.close()).toThrow(/lists b, which the article never/u)
    expect(() => createCitationCollector(["a", "a"])).toThrow(/repeats a/u)
  })
})
