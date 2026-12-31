import { beforeEach, expect, it, vi } from "vitest"

import { cloudflareHeaders } from "@/lib/site/cloudflare-headers"

const files = vi.hoisted(() => ({
  write: vi.fn(),
  manifest: vi.fn(),
  scoped: vi.fn<() => Promise<void>>(),
  paths: vi.fn<() => readonly string[]>(),
}))

vi.mock("node:fs", () => ({ writeFileSync: files.write }))
vi.mock("@/lib/site/export-privacy", () => ({
  assertHiddenArticleSlugsAreScoped: files.scoped,
}))
vi.mock("@/lib/site/hidden-article-export", () => ({
  assertHiddenArticlesAbsentFromManifest: files.manifest,
  hiddenArticleNoindexPaths: files.paths,
}))

beforeEach(() => {
  vi.resetModules()
  vi.resetAllMocks()
  files.scoped.mockResolvedValue(undefined)
})

it.each([
  { scenario: "a listed-only site", paths: [] },
  {
    scenario: "a hidden article and its proof",
    paths: ["/blog/hidden-fixture", "/posts/hidden-fixture/*"],
  },
])("writes the Cloudflare header rules for $scenario", async ({ paths }) => {
  files.paths.mockReturnValue(paths)
  await import("@/scripts/build-cloudflare-headers")

  expect(files.manifest).toHaveBeenCalledExactlyOnceWith("out")
  expect(files.scoped).toHaveBeenCalledExactlyOnceWith("out")
  expect(files.paths).toHaveBeenCalledExactlyOnceWith("out")
  expect(files.write.mock.calls).toEqual([
    ["out/_headers", cloudflareHeaders(paths)],
  ])
})

it("refuses to write Cloudflare rules when the export exposes a hidden slug", async () => {
  files.scoped.mockRejectedValue(new Error("Hidden slug in export"))
  await expect(import("@/scripts/build-cloudflare-headers")).rejects.toThrow(
    "Hidden slug in export"
  )
  expect(files.write).not.toHaveBeenCalled()
})
