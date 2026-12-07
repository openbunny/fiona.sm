import { describe, expect, it } from "vitest"

import {
  renewalProgress,
  renewalWindowDays,
} from "@/lib/canary/renewal-progress"

describe("renewalProgress", () => {
  it("counts the days elapsed inside the window", () => {
    expect(renewalProgress("2026-09-03", "2026-12-02", "2026-09-18")).toEqual({
      windowDays: 90,
      elapsedDays: 15,
      overdueDays: 0,
      fraction: 15 / 90,
    })
  })

  it("starts at zero on the signing date", () => {
    expect(
      renewalProgress("2026-09-03", "2026-12-02", "2026-09-03").fraction
    ).toBe(0)
  })

  it("fills the bar and counts overdue days past renew-by", () => {
    expect(
      renewalProgress("2026-09-03", "2026-12-02", "2026-12-12")
    ).toMatchObject({ overdueDays: 10, fraction: 1 })
  })

  it("rejects a renew-by date on or before the signing date", () => {
    expect(() =>
      renewalProgress("2026-09-03", "2026-09-03", "2026-09-03")
    ).toThrow("Renew-by 2026-09-03 is not after signing date 2026-09-03")
  })
})

describe("renewalWindowDays", () => {
  it("counts the days from signing to the renew-by date", () => {
    expect(renewalWindowDays("2026-12-04", "2027-01-03")).toBe(30)
    expect(renewalWindowDays("2026-09-03", "2026-12-02")).toBe(90)
  })

  it("rejects a renew-by date that is not after signing", () => {
    expect(() => renewalWindowDays("2026-09-03", "2026-09-03")).toThrow(
      "is not after signing date"
    )
  })
})
