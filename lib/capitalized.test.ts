import { describe, expect, it } from "vitest"

import { capitalized } from "@/lib/capitalized"

describe("capitalized", () => {
  it("upper-cases the first character and keeps the rest", () => {
    expect(capitalized("primary key")).toBe("Primary key")
    expect(capitalized("SHA-256")).toBe("SHA-256")
  })

  it("returns an empty string unchanged", () => {
    expect(capitalized("")).toBe("")
  })
})
