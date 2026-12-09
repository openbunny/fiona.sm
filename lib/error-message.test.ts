import { describe, expect, it } from "vitest"

import { errorMessage } from "@/lib/error-message"

describe("errorMessage", () => {
  it("reports an Error by its message alone", () => {
    expect(errorMessage(new TypeError("card absent"))).toBe("card absent")
  })

  it.each([
    ["a string", "card absent", "card absent"],
    ["a number", 3, "3"],
    ["undefined", undefined, "undefined"],
  ])(
    "reports %s thrown as a value by its string form",
    (_label, value, text) => {
      expect(errorMessage(value)).toBe(text)
    }
  )
})
