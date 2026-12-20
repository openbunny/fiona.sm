import { describe, expect, it } from "vitest"

import { decodeUtf8 } from "@/lib/utf8"

describe("decodeUtf8", () => {
  it("decodes well-formed UTF-8", () => {
    expect(decodeUtf8(new Uint8Array([0x66, 0xc3, 0xa9]))).toBe("fé")
  })

  it("throws on a malformed sequence instead of substituting U+FFFD", () => {
    expect(() => decodeUtf8(new Uint8Array([0x66, 0xc3]))).toThrow(TypeError)
  })
})
