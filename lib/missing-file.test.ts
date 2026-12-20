import { readFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { isMissingFile } from "@/lib/missing-file"

describe("isMissingFile", () => {
  it("accepts the error a read of an absent path rejects with", async () => {
    const error: unknown = await readFile(
      join(tmpdir(), `absent-${crypto.randomUUID()}`)
    ).catch((cause: unknown) => cause)
    expect(isMissingFile(error)).toBe(true)
  })

  it("rejects other errno codes and values without a code", () => {
    expect(
      isMissingFile(Object.assign(new Error("x"), { code: "EACCES" }))
    ).toBe(false)
    expect(isMissingFile(new Error("ENOENT"))).toBe(false)
    expect(isMissingFile(null)).toBe(false)
    expect(isMissingFile("ENOENT")).toBe(false)
  })
})
