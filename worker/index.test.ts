import { describe, expect, it, vi } from "vitest"

import worker from "@/worker/index"

function assets(page: Response) {
  const fetch = vi.fn((request: Request) => {
    expect(new URL(request.url).pathname).toBe("/404")
    return Promise.resolve(page.clone())
  })
  return { ASSETS: { fetch } }
}

const notFoundPage = () =>
  new Response("<html>not found</html>", {
    headers: {
      "Content-Type": "text/html",
      "Content-Security-Policy": "default-src 'self'",
      "Cache-Control": "public, max-age=31536000, immutable",
      ETag: '"404"',
    },
  })

describe("404 worker", () => {
  it("answers a missing path with the 404 page as utf-8 html, keeping its security headers", async () => {
    const response = await worker.fetch(
      new Request(`https://fiona.sm/img/${"a".repeat(128)}.webp`),
      assets(notFoundPage())
    )

    expect(response.status).toBe(404)
    expect(await response.text()).toBe("<html>not found</html>")
    expect(response.headers.get("content-type")).toBe(
      "text/html; charset=utf-8"
    )
    expect(response.headers.get("content-security-policy")).toBe(
      "default-src 'self'"
    )
  })

  it("forwards no client header but Accept-Encoding into the asset fetch", async () => {
    const env = assets(notFoundPage())
    await worker.fetch(
      new Request("https://fiona.sm/missing", {
        headers: {
          "Accept-Encoding": "br, gzip",
          "If-None-Match": '"404"',
          "If-Modified-Since": "Thu, 01 Jan 2026 00:00:00 GMT",
          Range: "bytes=0-0",
          Cookie: "session=1",
        },
      }),
      env
    )

    const [forwarded] = env.ASSETS.fetch.mock.calls[0] ?? []
    expect([...(forwarded?.headers ?? [])]).toEqual([
      ["accept-encoding", "br, gzip"],
    ])
  })

  it("never lets a miss be cached, whatever the path's own rule says", async () => {
    const response = await worker.fetch(
      new Request("https://fiona.sm/posts/example/missing.txt"),
      assets(notFoundPage())
    )

    expect(response.headers.get("cache-control")).toBe(
      "public, max-age=0, must-revalidate"
    )
    expect(response.headers.get("etag")).toBeNull()
  })

  it("answers HEAD with headers only", async () => {
    const response = await worker.fetch(
      new Request("https://fiona.sm/missing", { method: "HEAD" }),
      assets(notFoundPage())
    )

    expect(response.status).toBe(404)
    expect(response.body).toBeNull()
  })
})
