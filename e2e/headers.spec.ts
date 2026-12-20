// cspell:ignore elem fulfill
import { type Page, expect, test } from "@playwright/test"

import { canary } from "@/lib/canary/canary"
import { loadAnchor } from "@/lib/pqc/anchor"
import type { TrustPolicy } from "@/lib/pqc/policy"
import { iconUrls } from "@/lib/images/icon-urls"
import { wkdKeyHref, wkdPolicyHref } from "@/lib/publish/wkd"

const everyPath = [
  "/",
  "/privacy",
  "/blog",
  "/blog/tickerbox-cli",
  "/fiona.asc",
  "/canary.asc",
  "/posts.asc",
  "/posts/tickerbox-cli.txt",
  "/feed.xml",
  "/robots.txt",
  "/sitemap.xml",
  "/manifest.webmanifest",
  "/.well-known/security.txt",
  "/llms.txt",
  "/humans.txt",
  iconUrls.png192,
  wkdKeyHref(canary.email),
  wkdPolicyHref,
]

test("declares no-referrer in both the header and the document", async ({
  page,
}) => {
  const response = await page.goto("/")
  expect(response?.headers()["referrer-policy"]).toBe("no-referrer")
  await expect(page.locator('meta[name="referrer"]')).toHaveAttribute(
    "content",
    "no-referrer"
  )
})

test("sets security headers", async ({ request }) => {
  const response = await request.get("/")
  const headers = response.headers()
  expect(headers["x-content-type-options"]).toBe("nosniff")
  expect(headers["x-frame-options"]).toBe("DENY")
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'")
  expect(headers["referrer-policy"]).toBe("no-referrer")
  expect(headers["x-robots-tag"]).toBeUndefined()
  expect(headers["cross-origin-opener-policy"]).toBe("same-origin")
  expect(headers["cross-origin-resource-policy"]).toBe("same-origin")
  expect(headers["content-security-policy"]).toContain("object-src 'none'")
  expect(headers["content-security-policy"]).toContain("connect-src 'self'")
  const scriptSrc = (headers["content-security-policy"] ?? "")
    .split(";")
    .map((directive) => directive.trim().split(" "))
    .find(([name]) => name === "script-src")
  expect(scriptSrc).toEqual([
    "script-src",
    "'self'",
    "'unsafe-inline'",
    "https://static.cloudflareinsights.com/beacon.min.js/",
  ])
  const page = await response.text()
  const meta =
    /^<!DOCTYPE html><html[^>]*><head><meta charSet="utf-8"\/><meta http-equiv="Content-Security-Policy" content="([^"]*)"\/>/u.exec(
      page
    )?.[1] ?? ""
  const narrowed = meta.split(" ")
  expect(narrowed.slice(0, 2)).toEqual(["script-src", "'self'"])
  expect(narrowed.slice(-2)).toEqual([
    "'unsafe-inline'",
    "https://static.cloudflareinsights.com/beacon.min.js/",
  ])
  const hashes = narrowed.slice(2, -2)
  expect(hashes.length).toBeGreaterThan(0)
  for (const hash of hashes) {
    expect(hash).toMatch(/^'sha256-[A-Za-z0-9+/]+=*'$/u)
  }
  expect(headers["content-security-policy"]).toContain("style-src 'self'")
  expect(headers["content-security-policy"]).toContain("base-uri 'none'")
  expect(headers["content-security-policy"]).toContain("form-action 'none'")
  expect(headers["content-security-policy"]).toContain("default-src 'self'")
  expect(headers["content-security-policy"]).toContain("script-src-attr 'none'")
  expect(headers["content-security-policy"]).toContain("style-src-attr 'none'")
  expect(headers["content-security-policy"]).toContain("worker-src 'none'")
  expect(headers["content-security-policy"]).toContain("frame-src 'none'")
  expect(headers["content-security-policy"]).toContain(
    "upgrade-insecure-requests"
  )
  expect(headers["content-security-policy"]).not.toContain(
    "style-src 'self' 'unsafe-inline'"
  )
  expect(headers["content-security-policy"]).not.toContain("unsafe-eval")
  expect(headers["strict-transport-security"]).toContain("max-age=63072000")
  expect(headers["cross-origin-embedder-policy"]).toBe("credentialless")
  expect(headers["cache-control"]).toContain("must-revalidate")
})

for (const path of everyPath) {
  test(`carries the security headers on ${path}`, async ({ request }) => {
    const headers = (await request.get(path)).headers()
    expect(headers["x-content-type-options"]).toBe("nosniff")
    expect(headers["content-security-policy"]).toContain(
      "frame-ancestors 'none'"
    )
    expect(headers["strict-transport-security"]).toContain("max-age=63072000")
  })

  test(`sends no X-Robots-Tag on ${path}`, async ({ request }) => {
    const headers = (await request.get(path)).headers()
    expect(headers["x-robots-tag"]).toBeUndefined()
  })

  test(`bounds an injection to this origin on ${path}`, async ({ request }) => {
    const policy = (await request.get(path)).headers()[
      "content-security-policy"
    ]
    expect(policy).toContain("default-src 'self'")
    expect(policy).toContain("connect-src 'self'")
    expect(policy).toContain("object-src 'none'")
    expect(policy).toContain("base-uri 'none'")
    expect(policy).toContain("form-action 'none'")
  })

  test(`permits only the Cloudflare analytics beacon off origin on ${path}`, async ({
    request,
  }) => {
    const policy =
      (await request.get(path)).headers()["content-security-policy"] ?? ""
    expect(policy.match(/https?:\/\/[^\s;]+/g)).toEqual([
      "https://static.cloudflareinsights.com/beacon.min.js/",
    ])
    expect(policy).not.toContain("*")
  })

  test(`declares no reporting endpoint and requires no trusted type on ${path}`, async ({
    request,
  }) => {
    const headers = (await request.get(path)).headers()
    expect(headers["content-security-policy"]).not.toContain("report-uri")
    expect(headers["content-security-policy"]).not.toContain("report-to")
    expect(headers["content-security-policy"]).not.toContain(
      "require-trusted-types-for"
    )
    expect(headers["content-security-policy"]).not.toContain("trusted-types")
    expect(headers["reporting-endpoints"]).toBeUndefined()
    expect(headers["report-to"]).toBeUndefined()
    expect(headers["content-security-policy-report-only"]).toBeUndefined()
  })
}

test("caches the fixed-url favicon with a bounded lifetime", async ({
  request,
}) => {
  const headers = (await request.get("/favicon.ico")).headers()
  expect(headers["cache-control"]).toContain("max-age=86400")
  expect(headers["cache-control"]).toContain("stale-while-revalidate")
})

for (const path of ["/canary", "/privacy", "/blog", "/blog/tickerbox-cli"]) {
  test(`never serves ${path} from a stale cache`, async ({ request }) => {
    const headers = (await request.get(path)).headers()
    expect(headers["cache-control"]).toBe(
      "public, max-age=0, s-maxage=60, must-revalidate"
    )
    expect(headers["cache-control"]).not.toContain("stale-while-revalidate")
  })
}

for (const path of ["/does-not-exist", "/canary/2020-01-01.asc"]) {
  test(`answers ${path} from the framework's not-found route`, async ({
    request,
  }) => {
    const response = await request.get(path)
    expect(response.status()).toBe(404)

    const cacheControl = response.headers()["cache-control"] ?? ""
    expect(cacheControl).toContain("max-age=0")
    expect(cacheControl).toContain("must-revalidate")
    expect(cacheControl).not.toContain("stale-while-revalidate")
    expect(cacheControl).not.toMatch(/\bs-maxage=[1-9]/)
  })
}

for (const path of [
  `/img/${"a".repeat(128)}.webp`,
  `/posts/tickerbox-cli/${"b".repeat(64)}.txt`,
  `/opengraph-image/${"c".repeat(128)}`,
]) {
  test(`never caches a navigation to the missing ${path.split("/")[1]} file`, async ({
    page,
  }) => {
    const response = await page.goto(path)

    expect(response?.status()).toBe(404)
    expect(response?.headers()["cache-control"]).toBe(
      "public, max-age=0, must-revalidate"
    )
    expect(response?.headers()["content-security-policy"]).toContain(
      "frame-ancestors 'none'"
    )
  })
}

test("labels the unpublished archive 404 as html", async ({ request }) => {
  const response = await request.get("/canary/2020-01-01.asc")
  expect(response.status()).toBe(404)
  expect(response.headers()["content-type"]).toBe("text/html; charset=utf-8")
  expect(await response.text()).toContain("<html")
})

function collectViolations(page: Page): string[] {
  const violations: string[] = []
  const blocked = /content security policy|requires 'trusted/i
  page.on("console", (message) => {
    if (blocked.test(message.text())) {
      violations.push(message.text())
    }
  })
  page.on("pageerror", (error) => {
    if (blocked.test(error.message)) {
      violations.push(error.message)
    }
  })
  return violations
}

for (const route of [
  "/",
  "/blog",
  "/blog/worms-wmd",
  "/blog/verify-posts",
  "/canary",
  "/privacy",
  "/no-such-page",
]) {
  test(`renders ${route} with no content security policy violations`, async ({
    page,
  }) => {
    const violations = collectViolations(page)
    const response = await page.goto(route)
    expect(await response?.text()).toMatch(
      /<head[^>]*><meta charSet="utf-8"\/><meta http-equiv="Content-Security-Policy" content="script-src 'self' /u
    )
    await page.waitForLoadState("load")
    await expect.poll(() => violations).toEqual([])
  })
}

test("renders the cv pdf with no content security policy violations", async ({
  page,
}) => {
  const violations = collectViolations(page)
  const response = await page.goto("/cv")
  expect(response?.headers()["content-security-policy"]).toContain(
    "worker-src 'self'"
  )
  expect(await response?.text()).toMatch(
    /<head[^>]*><meta charSet="utf-8"\/><meta http-equiv="Content-Security-Policy" content="script-src 'self' 'sha256-/u
  )
  await expect(page.locator("canvas").first()).toBeAttached()
  await expect.poll(() => violations).toEqual([])
})

type Violation = {
  readonly directive: string
  readonly blocked: string
  readonly disposition: string
  readonly policy: string
}

async function recordViolations(
  page: Page
): Promise<() => Promise<Violation[]>> {
  await page.addInitScript(() => {
    const seen: Violation[] = []
    Object.defineProperty(window, "cspViolations", { value: seen })
    document.addEventListener("securitypolicyviolation", (event) => {
      seen.push({
        directive: event.effectiveDirective,
        blocked: event.blockedURI,
        disposition: event.disposition,
        policy: event.originalPolicy,
      })
    })
  })
  return () =>
    page.evaluate(
      () => (window as unknown as { cspViolations: Violation[] }).cspViolations
    )
}

const refusedByMetaPolicy = {
  directive: "script-src-elem",
  blocked: "inline",
  disposition: "enforce",
  policy: expect.stringMatching(/^script-src 'self' 'sha256-/u),
}

async function expectHydrated(page: Page): Promise<void> {
  const button = page.getByRole("button", { name: "copy statement" })
  await expect(async () => {
    await button.click()
    await expect(button).toHaveText("Copied", { timeout: 1_000 })
  }).toPass()
}

test("refuses a script element inserted into the hydrated page", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  const violations = await recordViolations(page)
  await page.goto("/canary")
  await expectHydrated(page)

  const injected = await page.evaluate(() => {
    const script = document.createElement("script")
    script.textContent = "document.documentElement.dataset.injected = 'dom'"
    document.body.append(script)
    return document.documentElement.dataset["injected"] ?? null
  })

  expect(injected).toBeNull()
  await expect.poll(violations).toEqual([refusedByMetaPolicy])
})

test("refuses an inline script injected into the served document", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  const violations = await recordViolations(page)
  const injection =
    "<script>document.documentElement.dataset.injected = 'parser'</script>"
  await page.route("**/canary", async (route) => {
    if (route.request().resourceType() !== "document") {
      await route.fallback()
      return
    }
    const response = await route.fetch()
    const html = await response.text()
    const end = html.lastIndexOf("</body>")
    expect(end).toBeGreaterThan(0)
    const headers = { ...response.headers() }
    delete headers["content-length"]
    delete headers["content-encoding"]
    await route.fulfill({
      status: response.status(),
      headers,
      body: `${html.slice(0, end)}${injection}${html.slice(end)}`,
    })
  })

  const response = await page.goto("/canary")
  expect(response?.headers()["content-security-policy"]).toContain(
    "script-src 'self' 'unsafe-inline'"
  )
  expect(await response?.text()).toContain(injection)
  await expectHydrated(page)

  await expect(page.locator("html")).not.toHaveAttribute("data-injected")
  await expect.poll(violations).toEqual([refusedByMetaPolicy])
})

test("serves each hashed share card as an immutable png", async ({
  page,
  request,
}) => {
  await page.goto("/")
  const card = await page
    .locator('meta[property="og:image"]')
    .getAttribute("content")
  expect(card).toMatch(/\/opengraph-image\/[0-9a-f]{128}/u)
  const response = await request.get(new URL(card ?? "").pathname)
  expect(response.status()).toBe(200)
  expect(response.headers()["content-type"]).toBe("image/png")
  expect(response.headers()["cache-control"]).toBe(
    "public, max-age=31536000, immutable"
  )
})

test("links the home page to its agent summary, feed, and privacy policy", async ({
  request,
}) => {
  const response = await request.get("/")
  expect(response.headers()["link"]).toBe(
    '</llms.txt>; rel="describedby"; type="text/plain", </feed.xml>; rel="alternate"; type="application/atom+xml", </privacy>; rel="privacy-policy"'
  )

  const llms = await request.get("/llms.txt")
  expect(llms.headers()["content-type"]).toMatch(/^text\/plain\b/u)
})

test("links a post page to its plain-text article, which names the post canonical", async ({
  request,
}) => {
  const post = await request.get("/blog/tickerbox-cli")
  expect(post.headers()["link"]).toBe(
    '</posts/tickerbox-cli.txt>; rel="alternate"; type="text/plain"'
  )

  const text = await request.get("/posts/tickerbox-cli.txt")
  expect(text.headers()["link"]).toMatch(
    /^<https?:\/\/[^/>]+\/blog\/tickerbox-cli>; rel="canonical"$/u
  )

  const verify = await request.get("/blog/verify-posts")
  expect(verify.headers()["link"]).toBeUndefined()
})

function publishedPolicyFiles(policy: TrustPolicy): string[] {
  if (policy.phase === "legacy") return []
  return [
    `/crypto/policy/${String(policy.epoch)}.json`,
    ...policy.identities.map((identity) => identity.certificate),
  ]
}

test("lets other origins read the public machine-readable files", async ({
  page,
  request,
}) => {
  await page.goto("/blog/tickerbox-cli")
  const card = new URL(
    (await page.locator('meta[property="og:image"]').getAttribute("content")) ??
      ""
  ).pathname
  for (const path of [
    ...publishedPolicyFiles(loadAnchor().policy),
    "/.well-known/security.txt",
    "/fiona.asc",
    "/canary.asc",
    "/posts.asc",
    "/feed.xml",
    "/llms.txt",
    "/llms-full.txt",
    "/humans.txt",
    "/security-policy.txt",
    "/robots.txt",
    "/sitemap.xml",
    "/posts/tickerbox-cli.txt",
    iconUrls.png192,
    card,
  ]) {
    const headers = (await request.get(path)).headers()
    expect(headers["access-control-allow-origin"], path).toBe("*")
    expect(headers["cross-origin-resource-policy"], path).toBe("cross-origin")
    expect(headers["access-control-allow-credentials"], path).toBeUndefined()
  }
  for (const path of ["/", "/blog/tickerbox-cli", "/cv"]) {
    const headers = (await request.get(path)).headers()
    expect(headers["access-control-allow-origin"], path).toBeUndefined()
    expect(headers["cross-origin-resource-policy"], path).toBe("same-origin")
  }
})

test("keeps the not-found page out of the index by its robots meta", async ({
  page,
}) => {
  const response = await page.goto("/no-such-page")
  expect(response?.status()).toBe(404)
  const robots = await page
    .locator('meta[name="robots"]')
    .evaluateAll((tags) => tags.map((tag) => tag.getAttribute("content")))
  expect(robots).toContain("noindex, follow")
  expect(robots.filter((content) => content?.startsWith("index"))).toEqual([])
})

test("revalidates an unpublished post archive", async ({ request }) => {
  const response = await request.get("/posts/tickerbox-cli/missing.txt")
  expect(response.status()).toBe(404)
  expect(response.headers()["cache-control"]).toBe(
    "public, max-age=0, must-revalidate"
  )
})

test("redirects resume aliases permanently to the canonical PDF URL", async ({
  request,
}) => {
  for (const alias of ["/resume", "/CV"]) {
    const response = await request.get(alias, { maxRedirects: 0 })
    expect(response.status()).toBe(308)
    expect(
      new URL(response.headers()["location"] ?? "", response.url()).pathname
    ).toBe("/cv")
  }
})

test("permits a same-origin rendering worker on the CV page only", async ({
  request,
}) => {
  const cv = await request.get("/cv")
  expect(cv.headers()["content-security-policy"]).toContain("worker-src 'self'")

  const home = await request.get("/")
  expect(home.headers()["content-security-policy"]).toContain(
    "worker-src 'none'"
  )
})

test("opens the CV as a browser-rendered HTML page", async ({
  page,
  request,
}) => {
  const html = await request.get("/cv")
  expect(html.status()).toBe(200)
  expect(html.headers()["content-type"]).toContain("text/html")

  const source = await request.get("/cv.pdf")
  expect(source.status()).toBe(200)
  expect(source.headers()["content-type"]).toContain("application/pdf")
  expect(source.headers()["content-disposition"]).toContain("inline")

  const signature = await request.get("/cv.pdf.asc")
  expect(signature.status()).toBe(200)
  expect(signature.headers()["content-type"]).toBe("application/pgp-signature")

  await page.goto("/cv")
  await expect(page.getByRole("heading", { name: "fiona" })).toBeVisible()
  await expect(
    page.getByRole("link", { name: "Download PDF", exact: true })
  ).toBeVisible()
  await page.getByText("preview the original pdf").click()
  await expect(page.locator(".cv-canvas").first()).toBeVisible()
  await expect(page.getByRole("button", { name: "save pdf" })).toBeVisible()
  expect(await page.locator(".cv-canvas").count()).toBeGreaterThan(0)
})

test("zooms the CV with compact controls and pans while dragging", async ({
  page,
}) => {
  await page.goto("/cv")
  await page.getByText("preview the original pdf").click()
  await expect(page.locator(".cv-canvas").first()).toBeVisible()
  await page.getByRole("button", { name: "zoom in" }).click()
  await expect(page.getByRole("button", { name: "reset zoom" })).toHaveText(
    "125%"
  )
  await expect(page.locator(".cv-scroll")).toHaveAttribute(
    "data-draggable",
    "true"
  )

  const scroll = page.locator(".cv-scroll")
  await scroll.evaluate((element) => {
    element.scrollLeft = 50
    element.scrollTop = 80
  })

  await scroll.scrollIntoViewIfNeeded()
  const bounds = await scroll.boundingBox()
  expect(bounds).not.toBeNull()
  const x = (bounds?.x ?? 0) + Math.min((bounds?.width ?? 0) / 2, 180)
  const y = (bounds?.y ?? 0) + Math.min((bounds?.height ?? 0) / 2, 180)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 35, y - 30, { steps: 5 })
  await page.mouse.up()

  await expect
    .poll(async () => scroll.evaluate((el) => el.scrollLeft))
    .toBeGreaterThan(50)
  await page.getByRole("button", { name: "reset zoom" }).click()
  await expect(scroll).toHaveAttribute("data-draggable", "false")
  await expect(page.getByRole("button", { name: "reset zoom" })).toHaveText(
    "100%"
  )
})

test("downloads the original PDF from the viewer save button", async ({
  page,
}) => {
  await page.goto("/cv")
  await page.getByText("preview the original pdf").click()
  const saved = page.waitForEvent("download")
  await page.getByRole("button", { name: "save pdf" }).click()
  expect((await saved).suggestedFilename()).toBe("fiona-cv.pdf")
})

test("saves the original PDF with Ctrl+S", async ({ page }) => {
  await page.goto("/cv")
  await expect(page.getByText("preview the original pdf")).toBeVisible()
  const saved = page.waitForEvent("download")
  await page.keyboard.press("Control+s")
  expect((await saved).suggestedFilename()).toBe("fiona-cv.pdf")
})

test("serves the self-hosted PDF rendering worker", async ({ request }) => {
  const worker = await request.get("/vendor/pdf.worker.min.mjs")
  expect(worker.status()).toBe(200)
  expect(worker.headers()["content-type"]).toMatch(/javascript/u)
  expect((await worker.body()).length).toBeGreaterThan(10_000)
})

test("exposes the CV and homepage for recruitment search", async ({
  page,
  request,
}) => {
  for (const path of ["/", "/cv"]) {
    const response = await request.get(path)
    expect(response.headers()["x-robots-tag"]).toBeUndefined()
  }

  const sitemap = await request.get("/sitemap.xml")
  expect(sitemap.status()).toBe(200)
  expect(await sitemap.text()).toContain("https://fiona.sm/cv")

  await page.goto("/cv")
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "index, follow, max-video-preview:-1, max-image-preview:large, max-snippet:-1"
  )
  await expect(page.locator('meta[name="googlebot"]')).toHaveAttribute(
    "content",
    "index, follow, max-video-preview:-1, max-image-preview:large, max-snippet:-1"
  )
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /\/cv$/u
  )
  const structured = (
    await page.locator('script[type="application/ld+json"]').allTextContents()
  ).find((block) => block.includes('"@type":"ProfilePage"'))
  expect(structured).toContain('"@type":"Person"')
  expect(structured).toContain('"jobTitle":"Principal Software Engineer"')
})

test("centers the home head, its seascape and the curriculum vitae link", async ({
  page,
}) => {
  await page.goto("/")
  const header = page.locator("header").first()
  const badge = header.getByRole("link", { name: "Curriculum vitae" })
  await expect(badge).toHaveAttribute("href", "/cv")
  await expect(header.locator("svg").first()).toBeVisible()

  const offsets = await header.evaluate((element) => {
    const center = (node: Element): number => {
      const box = node.getBoundingClientRect()
      return box.x + box.width / 2
    }
    const headerCenter = center(element)
    return {
      seascape: center(element.querySelector("svg") ?? element) - headerCenter,
      badge:
        center(element.querySelector("a[href='/cv']") ?? element) -
        headerCenter,
    }
  })

  expect(Math.abs(offsets.seascape)).toBeLessThan(2)
  expect(Math.abs(offsets.badge)).toBeLessThan(2)
})
