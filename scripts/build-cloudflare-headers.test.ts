import { expect, it, vi } from "vitest"

const files = vi.hoisted(() => ({ write: vi.fn() }))

vi.mock("node:fs", () => ({
  readdirSync: () => [
    "index.html",
    "404.html",
    "_headers",
    "_next/static/chunks/app.js",
  ],
  statSync: () => ({ isFile: () => true }),
  readFileSync: () => "<html><head><script>self.boot()</script></head></html>",
  writeFileSync: files.write,
}))

it("writes Cloudflare headers for exported assets and omits control files", async () => {
  await import("@/scripts/build-cloudflare-headers")

  expect(files.write).toHaveBeenCalledOnce()
  const [path, contents] = files.write.mock.calls[0] as [string, string]
  expect(path).toBe("out/_headers")
  expect(contents).toContain("/*\n")
  expect(contents).toContain("/_next/static/*\n")
  expect(contents).not.toContain("/_headers\n")
  expect(contents).toMatch(
    /^\/\n(?:.*\n)*?.*script-src 'self' 'sha256-[A-Za-z0-9+/]+=*' 'unsafe-inline'/mu
  )
})
