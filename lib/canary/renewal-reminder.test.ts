import { describe, expect, it } from "vitest"

import {
  RENEWAL_WARNING_LEAD_DAYS,
  policyExpiryMessage,
  releaseAdmits,
  canaryRenewalCheck,
  canaryRenewalMessage,
} from "@/lib/canary/renewal-reminder"
import { addIsoDays } from "@/lib/iso-date"

const renewBy = "2026-12-29"

describe("canaryRenewalCheck", () => {
  it("is current comfortably ahead of renew-by", () => {
    const check = canaryRenewalCheck(renewBy, "2026-09-01")
    expect(check.state).toBe("current")
    expect(check.daysRemaining).toBe(119)
  })

  it("is current the day after the warning window opens", () => {
    const check = canaryRenewalCheck(
      renewBy,
      addIsoDays(renewBy, -(RENEWAL_WARNING_LEAD_DAYS + 1))
    )
    expect(check.state).toBe("current")
    expect(check.daysRemaining).toBe(RENEWAL_WARNING_LEAD_DAYS + 1)
  })

  it("is approaching exactly at the warning lead time", () => {
    const check = canaryRenewalCheck(
      renewBy,
      addIsoDays(renewBy, -RENEWAL_WARNING_LEAD_DAYS)
    )
    expect(check.state).toBe("approaching")
    expect(check.daysRemaining).toBe(RENEWAL_WARNING_LEAD_DAYS)
  })

  it("is approaching the day before renew-by", () => {
    const check = canaryRenewalCheck(renewBy, "2026-12-28")
    expect(check.state).toBe("approaching")
    expect(check.daysRemaining).toBe(1)
  })

  it("is approaching on the renew-by date itself", () => {
    const check = canaryRenewalCheck(renewBy, renewBy)
    expect(check.state).toBe("approaching")
    expect(check.daysRemaining).toBe(0)
  })

  it("is expired the day after renew-by", () => {
    const check = canaryRenewalCheck(renewBy, "2026-12-30")
    expect(check.state).toBe("expired")
    expect(check.daysRemaining).toBe(-1)
  })

  it("is expired long after renew-by", () => {
    const check = canaryRenewalCheck(renewBy, "2027-03-29")
    expect(check.state).toBe("expired")
    expect(check.daysRemaining).toBe(-90)
  })

  it("throws a clear error on a malformed renew-by date", () => {
    expect(() => canaryRenewalCheck("29 December 2026", "2026-09-01")).toThrow(
      "Invalid ISO date: 29 December 2026"
    )
  })

  it("throws a clear error on a malformed today argument", () => {
    expect(() => canaryRenewalCheck(renewBy, "not-a-date")).toThrow(
      "Invalid ISO date: not-a-date"
    )
  })
})

describe("policyExpiryMessage", () => {
  const expires = "2027-12-04T16:20:00Z"

  it("stays silent while more than the lead remains", () => {
    expect(
      policyExpiryMessage(1, expires, addIsoDays("2027-12-04", -61))
    ).toBeUndefined()
  })

  it("warns from the lead on, naming the epoch, date and procedure", () => {
    const message = policyExpiryMessage(
      1,
      expires,
      addIsoDays("2027-12-04", -60)
    )
    expect(message).toContain("epoch 1 expires 4 december 2027 (60 day(s))")
    expect(message).toContain("PQC_CEREMONY.md")
  })

  it("keeps warning after the policy has expired", () => {
    expect(policyExpiryMessage(1, expires, "2027-12-10")).toContain(
      "(-6 day(s))"
    )
  })
})

describe("releaseAdmits", () => {
  it("admits a release with more than the minimum left, on UTC dates", () => {
    expect(releaseAdmits("2027-01-03", addIsoDays("2027-01-03", -8))).toBe(true)
  })

  it("refuses a release with exactly the minimum left, and after", () => {
    expect(releaseAdmits("2027-01-03", addIsoDays("2027-01-03", -7))).toBe(
      false
    )
    expect(releaseAdmits("2027-01-03", "2027-01-04")).toBe(false)
  })

  it("closes releases on the day the reminder starts failing", () => {
    const lastOpen = addIsoDays("2027-01-03", -RENEWAL_WARNING_LEAD_DAYS - 1)
    const firstClosed = addIsoDays("2027-01-03", -RENEWAL_WARNING_LEAD_DAYS)
    expect(releaseAdmits("2027-01-03", lastOpen)).toBe(true)
    expect(canaryRenewalCheck("2027-01-03", lastOpen).state).toBe("current")
    expect(releaseAdmits("2027-01-03", firstClosed)).toBe(false)
    expect(canaryRenewalCheck("2027-01-03", firstClosed).state).toBe(
      "approaching"
    )
  })
})

describe("canaryRenewalMessage", () => {
  it("reads as informational, not a warning, when current", () => {
    const message = canaryRenewalMessage(
      canaryRenewalCheck(renewBy, "2026-09-01")
    )
    expect(message).toContain("canary renewal current")
    expect(message).toContain("119 day(s)")
    expect(message).toContain("29 december 2026")
    expect(message).not.toContain("EXPIRED")
  })

  it("reads as an actionable warning when approaching", () => {
    const message = canaryRenewalMessage(
      canaryRenewalCheck(renewBy, "2026-12-24")
    )
    expect(message).toContain("canary renewal approaching")
    expect(message).toContain("5 day(s) left")
    expect(message).toContain("YubiKey")
    expect(message).not.toContain("EXPIRED")
  })

  it("reads more seriously than the approaching warning when expired", () => {
    const message = canaryRenewalMessage(
      canaryRenewalCheck(renewBy, "2027-01-05")
    )
    expect(message).toContain("EXPIRED")
    expect(message).toContain("7 day(s) ago")
    expect(message).toContain("stale now")
  })
})
