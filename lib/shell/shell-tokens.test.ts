import fc from "fast-check"
import { describe, expect, it } from "vitest"

import { shellTokens } from "@/lib/shell/shell-tokens"

const command = fc.string({ maxLength: 200 })

function tokenizedRejoins(text: string): boolean {
  try {
    return (
      shellTokens(text)
        .map((token) => token.text)
        .join("") === text
    )
  } catch (error) {
    return String(error).includes("Unbalanced quotes")
  }
}

function kindsAreNamed(text: string): boolean {
  const kinds = new Set(["cmd", "flag", "str", "text", "space"])
  try {
    return shellTokens(text).every((token) => kinds.has(token.kind))
  } catch {
    return true
  }
}

describe("shellTokens", () => {
  it("rejoins to exactly the command it tokenized, or refuses unbalanced quotes", () => {
    expect(() =>
      fc.assert(fc.property(command, tokenizedRejoins))
    ).not.toThrow()
  })

  it("gives every token one of the five named kinds", () => {
    expect(() => fc.assert(fc.property(command, kindsAreNamed))).not.toThrow()
  })
})
