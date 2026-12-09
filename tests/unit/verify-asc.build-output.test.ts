import { execa } from "execa"
import { describe, expect, it } from "vitest"

import { requireBuildOutput } from "@/tests/support/build-output"

describe("scripts/verify-asc.ts on the built tree", () => {
  it("exits 0 silently", async () => {
    requireBuildOutput("public/cv.pdf")

    const result = await execa("bun", ["run", "scripts/verify-asc.ts"], {
      reject: false,
    })

    expect(result.stderr).toBe("")
    expect(result.stdout).toBe("")
    expect(result.exitCode).toBe(0)
  }, 120_000)
})
