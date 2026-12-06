import { expect, it, vi } from "vitest"

import { cloudflareHeaders } from "@/lib/site/cloudflare-headers"

const files = vi.hoisted(() => ({ write: vi.fn() }))

vi.mock("node:fs", () => ({ writeFileSync: files.write }))

it("writes the Cloudflare header rules into the export", async () => {
  await import("@/scripts/build-cloudflare-headers")

  expect(files.write.mock.calls).toEqual([
    ["out/_headers", cloudflareHeaders()],
  ])
})
