import { afterEach, describe, expect, it, vi } from "vitest"

import { canary } from "@/lib/canary/canary"
import { canaryFreshness } from "@/lib/canary/canary-status"
import { addIsoDays } from "@/lib/iso-date"

const signedOn = "2026-08-25"
const renewBy = "2026-11-25"

describe("canaryFreshness", () => {
  it("is valid on the renew-by date", () => {
    expect(canaryFreshness(signedOn, renewBy, "2026-11-25")).toBe("valid")
  })

  it("is valid the day before renew-by", () => {
    expect(canaryFreshness(signedOn, renewBy, "2026-11-24")).toBe("valid")
  })

  it("is expired the day after renew-by", () => {
    expect(canaryFreshness(signedOn, renewBy, "2026-11-26")).toBe("expired")
  })

  it("is valid on the signing date itself", () => {
    expect(canaryFreshness(signedOn, renewBy, "2026-08-25")).toBe("valid")
  })

  it("is future when the visitor clock is a day before signing", () => {
    expect(canaryFreshness(signedOn, renewBy, "2026-08-24")).toBe("future")
  })

  it("is future long before the signing date", () => {
    expect(canaryFreshness(signedOn, renewBy, "2019-01-01")).toBe("future")
  })
})

describe("canaryFreshness against the published statement", () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  function at(instant: string): ReturnType<typeof canaryFreshness> {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date(instant))
    return canaryFreshness(canary.signedOn, canary.renewBy)
  }

  it("stays valid through the last utc second of the renew-by date", () => {
    expect(at(`${canary.renewBy}T23:59:59Z`)).toBe("valid")
    expect(at(`${addIsoDays(canary.renewBy, 1)}T00:00:00Z`)).toBe("expired")
  })

  it("reads a clock one utc second before the signing date as future", () => {
    expect(at(`${addIsoDays(canary.signedOn, -1)}T23:59:59Z`)).toBe("future")
    expect(at(`${canary.signedOn}T00:00:00Z`)).toBe("valid")
  })
})
