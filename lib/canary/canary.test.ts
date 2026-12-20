import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

import { canary } from "@/lib/canary/canary"
import {
  RENEWAL_WARNING_LEAD_DAYS,
  releaseAdmits,
} from "@/lib/canary/renewal-reminder"
import { fingerprintRows } from "@/lib/canary/fingerprint"
import { addIsoDays, daysUntil, statementDateTime } from "@/lib/iso-date"
import { maxRenewDays } from "@/lib/renew/renew-days"

describe("canary key material", () => {
  it("matches the published public key", () => {
    const root = process.cwd()
    expect(canary.publicKey).toBe(
      readFileSync(join(root, "public/fiona.asc"), "utf8")
    )
  })

  it("publishes a signed statement", () => {
    expect(canary.signedStatement).toBe(
      readFileSync(join(process.cwd(), "public/canary.asc"), "utf8")
    )
  })

  it("uses a fingerprint that formats into two readable rows", () => {
    const rows = fingerprintRows(canary.fingerprint)
    expect(`${rows.top}${rows.bottom}`.replaceAll(" ", "")).toBe(
      canary.fingerprint
    )
  })
})

describe("canary prior fingerprints", () => {
  it("never repeats the current fingerprint", () => {
    expect(canary.priorFingerprints).not.toContain(canary.fingerprint)
  })

  it("lists only uppercase hex fingerprints", () => {
    for (const fingerprint of canary.priorFingerprints) {
      expect(fingerprint).toMatch(/^[0-9A-F]{40}$/)
    }
  })

  it("lists each fingerprint once", () => {
    expect(new Set(canary.priorFingerprints).size).toBe(
      canary.priorFingerprints.length
    )
  })
})

describe("canary signing instant", () => {
  it("is a well-formed utc instant", () => {
    expect(statementDateTime(canary.signedAt)).toMatch(/ utc$/)
  })
})

describe("canary renewal window", () => {
  it("leaves more than the release minimum before renewBy on the signing date", () => {
    expect(releaseAdmits(canary.renewBy, canary.signedOn)).toBe(true)
  })

  it("closes releases on the last open day before renewBy", () => {
    expect(
      releaseAdmits(
        canary.renewBy,
        addIsoDays(canary.renewBy, -(RENEWAL_WARNING_LEAD_DAYS + 1))
      )
    ).toBe(true)
    expect(
      releaseAdmits(
        canary.renewBy,
        addIsoDays(canary.renewBy, -RENEWAL_WARNING_LEAD_DAYS)
      )
    ).toBe(false)
  })

  it("spans at least one day from the signing date", () => {
    expect(daysUntil(canary.renewBy, canary.signedOn)).toBeGreaterThanOrEqual(1)
  })

  it("never spans more than the longest window renew will sign", () => {
    expect(daysUntil(canary.renewBy, canary.signedOn)).toBeLessThanOrEqual(
      maxRenewDays
    )
  })
})
