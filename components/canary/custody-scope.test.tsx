/** @vitest-environment jsdom */

import { cleanup, render } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { CustodyScopeNote } from "@/components/canary/custody-scope"
import { loadAnchor } from "@/lib/pqc/anchor"
import { policyKeyScope } from "@/lib/renew/canary-text"

const anchor = loadAnchor()

afterEach(() => {
  cleanup()
})

function scopeText(
  scope: Parameters<typeof CustodyScopeNote>[0]["scope"],
  signedAt = "2026-12-04T13:59:12Z"
): { readonly kind: string | null; readonly text: string } {
  const { container } = render(
    <CustodyScopeNote scope={scope} parsed={anchor} signedAt={signedAt} />
  )
  const element = container.querySelector("[data-scope]")
  return {
    kind: element?.getAttribute("data-scope") ?? null,
    text: container.textContent,
  }
}

describe("CustodyScopeNote", () => {
  it("does not stretch the singular clause over every listed key", () => {
    const { kind, text } = scopeText({ kind: "unnamed" })
    const count = String(anchor.policy.identities.length)
    expect(kind).toBe("unnamed")
    expect(text).toContain(`this page lists ${count} signing keys`)
    expect(text).toContain(`it is not a custody statement about all ${count}`)
    expect(text).toContain("says nothing about who holds the key")
  })

  it("dates the statement against the policy only when it predates the policy", () => {
    expect(scopeText({ kind: "unnamed" }).text).toContain(
      "4 december 2026 13:59 utc; epoch 1, the policy that names all 3 keys, was issued later"
    )
    expect(
      scopeText({ kind: "unnamed" }, "2027-01-01T00:00:00Z").text
    ).not.toContain("issued later")
  })

  it.each([
    ["classical", "the classical key the statement lists"],
    ["every-listed", "every key the statement lists (3)"],
  ] as const)(
    "reports %s custody as the statement names it",
    (custody, phrase) => {
      const { kind, text } = scopeText({
        kind: "named",
        ...policyKeyScope(anchor, custody),
      })
      expect(kind).toBe("named")
      expect(text).toContain(phrase)
      expect(text).toContain("is the policy this page shows")
    }
  )

  it("says so when the statement names a different policy", () => {
    const { text } = scopeText({
      kind: "named",
      ...policyKeyScope(anchor, "classical"),
      policySha256: "0".repeat(64),
    })
    expect(text).toContain("differs from the policy this page shows")
  })

  it("says so when the statement names the policy's digest with other keys", () => {
    const scope = policyKeyScope(anchor, "classical")
    const { text } = scopeText({
      kind: "named",
      ...scope,
      keys: scope.keys.map((key) =>
        key.role === "composite" ? { ...key, fingerprint: "f".repeat(64) } : key
      ),
    })
    expect(text).toContain("differs from the policy this page shows")
  })

  it("shows an unrecognised wording as unknown, not as covered", () => {
    const { kind, text } = scopeText({
      kind: "unrecognised",
      reason: "clauses 1 and 2 match no wording this site knows",
    })
    expect(kind).toBe("unrecognised")
    expect(text).toContain("this page cannot tell which keys")
    expect(text).not.toMatch(/\bcover\b/)
  })
})
