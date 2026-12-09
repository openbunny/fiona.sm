import { describe, expect, it } from "vitest"

import { exportPrivacyProblems } from "@/lib/site/export-privacy"
import { requireBuildOutput } from "@/tests/support/build-output"

describe("the static export", () => {
  it("contains no key, environment, backup, source-map or draft file and no private-key or draft marker", async () => {
    expect(await exportPrivacyProblems(requireBuildOutput("out"))).toEqual([])
  })
})
