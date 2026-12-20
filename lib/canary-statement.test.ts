import { describe, expect, it } from "vitest"

import { statementRenewBy } from "@/lib/canary-statement"
import { buildCanaryPlaintext } from "@/lib/renew/canary-text"

const zeroHash = "0".repeat(64)

function plaintextRenewingBy(renewBy: string): string {
  return buildCanaryPlaintext({
    name: "fiona",
    email: "mail@fiona.sm",
    signedAt: "2026-08-25T12:00:00Z",
    renewBy,
    moneroBlockHeight: 1,
    moneroBlockHash: zeroHash,
  })
}

describe("statementRenewBy", () => {
  it("reads the renew-by date the statement commits to", () => {
    expect(statementRenewBy(plaintextRenewingBy("2026-11-23"))).toBe(
      "2026-11-23"
    )
  })

  it.each([
    ["no date", "This statement has no renewal sentence."],
    [
      "two dates",
      [
        plaintextRenewingBy("2026-05-01"),
        plaintextRenewingBy("2026-05-02"),
      ].join("\n"),
    ],
  ])("refuses a statement with %s", (_case, text) => {
    expect(() => statementRenewBy(text)).toThrow(
      /Statement names a renew-by date \d times, expected exactly once/
    )
  })
})
