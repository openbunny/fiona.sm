import { beforeEach, expect, it, vi } from "vitest"

const files = vi.hoisted(() => ({
  names: ["index.html", "blog/post.html", "_next/static/app.js"],
  write: vi.fn<(path: string, html: string) => void>(),
}))

vi.mock("node:fs", () => ({
  readdirSync: () => files.names,
  readFileSync: () =>
    '<html><head><meta charSet="utf-8"/><script>self.boot()</script></head></html>',
  writeFileSync: files.write,
}))

beforeEach(() => {
  vi.resetModules()
  files.write.mockClear()
})

it("gives every exported page its own CSP meta element and skips other files", async () => {
  files.names = ["index.html", "blog/post.html", "_next/static/app.js"]
  await import("@/scripts/inject-csp-meta")

  expect(files.write.mock.calls.map(([path]) => path)).toEqual([
    "out/index.html",
    "out/blog/post.html",
  ])
  for (const [, html] of files.write.mock.calls) {
    expect(html).toMatch(
      /^<html><head><meta charSet="utf-8"\/><meta http-equiv="Content-Security-Policy" content="script-src 'self' 'sha256-/u
    )
  }
})

it("fails on an export with no pages", async () => {
  files.names = ["_next/static/app.js"]

  await expect(import("@/scripts/inject-csp-meta")).rejects.toThrow(
    /no HTML page/u
  )
})
