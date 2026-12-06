import { expect, test } from "@playwright/test"
import type { Locator, Page } from "@playwright/test"

import { posts } from "@/lib/blog/posts"

const MIGRATION = "/blog/post-quantum-migration"

type Bibliography = {
  readonly cited: ReadonlySet<string>
  readonly listed: ReadonlySet<string>
}

async function bibliographyOf(page: Page): Promise<Bibliography> {
  const hrefs = await page
    .locator('article a[href^="#ref-"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute("href")))
  const listed = await page
    .locator('#references + ol > li[id^="ref-"]')
    .evaluateAll((items) => items.map((item) => item.id))
  return {
    cited: new Set(hrefs.map((href) => (href ?? "").slice("#ref-".length))),
    listed: new Set(listed.map((id) => id.slice("ref-".length))),
  }
}

async function tabTo(page: Page, target: Locator): Promise<void> {
  await target.focus()
  await page.keyboard.press("Shift+Tab")
  await page.keyboard.press("Tab")
}

async function showsFocusRing(target: Locator): Promise<boolean> {
  return target.evaluate(
    (element) =>
      element === document.activeElement &&
      element.matches(":focus-visible") &&
      getComputedStyle(element).outlineStyle !== "none"
  )
}

type RoundTrip = {
  readonly forwardRing: boolean
  readonly forwardHash: string
  readonly referenceInView: boolean
  readonly backRing: boolean
  readonly backHash: string
  readonly derivationOpened: boolean
  readonly citationInView: boolean
  readonly expected: { readonly reference: string; readonly citation: string }
}

async function followCitationRoundTrip(page: Page): Promise<RoundTrip> {
  const derivation = page
    .locator("article details")
    .filter({ has: page.locator('a[id^="cite-"]') })
    .first()
  const inside = derivation.locator('a[id^="cite-"]').first()
  const citation = (await inside.getAttribute("id")) ?? ""
  const reference = (await inside.getAttribute("href")) ?? ""
  const derivationClosed = !(await derivation.evaluate(
    (element) => (element as HTMLDetailsElement).open
  ))

  const first = page.locator('article a[id^="cite-"]').first()
  const firstTarget = (await first.getAttribute("href")) ?? ""
  await tabTo(page, first)
  const forwardRing = await showsFocusRing(first)
  await page.keyboard.press("Enter")
  await page.waitForURL(`**${firstTarget}`)
  const forwardHash = new URL(page.url()).hash
  const referenceInView = await page.locator(firstTarget).isVisible()

  const backLink = page.locator(`${reference} a[href="#${citation}"]`)
  await tabTo(page, backLink)
  const backRing = await showsFocusRing(backLink)
  await page.keyboard.press("Enter")
  await page.waitForURL(`**#${citation}`)
  await expect(inside).toBeInViewport()

  return {
    forwardRing,
    forwardHash,
    referenceInView,
    backRing,
    backHash: new URL(page.url()).hash,
    derivationOpened:
      derivationClosed &&
      (await derivation.evaluate(
        (element) => (element as HTMLDetailsElement).open
      )),
    citationInView: await inside.isVisible(),
    expected: { reference: firstTarget, citation: `#${citation}` },
  }
}

function expectRoundTrip(trip: RoundTrip): void {
  expect(trip).toEqual({
    forwardRing: true,
    forwardHash: trip.expected.reference,
    referenceInView: true,
    backRing: true,
    backHash: trip.expected.citation,
    derivationOpened: true,
    citationInView: true,
    expected: trip.expected,
  })
  expect(trip.expected.citation).toMatch(/^#cite-.+-\d+$/u)
}

test.describe("citations with JavaScript", () => {
  for (const post of posts) {
    test(`${post.slug} lists every cited reference`, async ({ page }) => {
      await page.goto(post.href)
      const { cited, listed } = await bibliographyOf(page)
      expect(cited.size).toBeGreaterThan(0)
      expect(listed).toEqual(cited)
    })
  }

  test("a keyboard user reaches a reference and returns into a closed derivation after hydration", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"])
    await page.goto(MIGRATION)
    await page.locator("#cite > summary").click()
    const copy = page.getByRole("button", { name: "copy plain citation" })
    await copy.click()
    await expect(copy).toHaveText("copied")
    await page.locator("#cite > summary").click()
    expectRoundTrip(await followCitationRoundTrip(page))
  })
})

test.describe("citations without JavaScript", () => {
  test.use({ javaScriptEnabled: false })

  for (const post of posts) {
    test(`${post.slug} lists every cited reference`, async ({ page }) => {
      await page.goto(post.href)
      const { cited, listed } = await bibliographyOf(page)
      expect(cited.size).toBeGreaterThan(0)
      expect(listed).toEqual(cited)
    })
  }

  test("a keyboard user reaches a reference and returns into a closed derivation", async ({
    page,
  }) => {
    await page.goto(MIGRATION)
    await expect(page.locator("article details").first()).toBeAttached()
    expectRoundTrip(await followCitationRoundTrip(page))
  })
})
