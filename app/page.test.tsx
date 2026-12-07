// cspell:ignore fionapesch
/** @vitest-environment jsdom */

import { screen, within } from "@testing-library/react"
import { renderToReadableStream } from "react-dom/server"
import { afterEach, describe, expect, it } from "vitest"

import Page from "@/app/page"
import { posts, requirePostBySlug } from "@/lib/blog/posts"
import { canary } from "@/lib/canary/canary"
import { fingerprintSpoken } from "@/lib/canary/fingerprint"
import { renewalWindowDays } from "@/lib/canary/renewal-progress"
import { formatLongDate } from "@/lib/iso-date"
import { loadAnchor } from "@/lib/pqc/anchor"
import { policyPath } from "@/lib/pqc/policy"
import { signingKeys } from "@/lib/pqc/signing-keys"
import { homeJsonLd, personSameAs } from "@/lib/site/structured-data"

afterEach(() => {
  document.body.innerHTML = ""
})

async function renderPage(): Promise<void> {
  const stream = await renderToReadableStream(<Page />)
  await stream.allReady
  document.body.innerHTML = await new Response(stream).text()
}

describe("Page (personal home)", () => {
  it("opens with the canary's display name as the main heading", async () => {
    await renderPage()

    const h1 = screen.getByRole("heading", { level: 1 })
    expect(h1.textContent).toBe(canary.displayName)
  })

  it("links the hire-me badge directly to the canonical cv URL", async () => {
    await renderPage()

    const badge = screen.getByRole("link", { name: "hire me" })
    expect(badge.getAttribute("href")).toBe("/cv")
    expect(badge.className.split(" ")).toContain("hire-me-banner")

    const animatedPlate = document.querySelector("header picture")
    expect(animatedPlate).not.toBeNull()
    expect(badge.closest("header")).toBe(animatedPlate?.closest("header"))
  })

  it("links the latest post in a top banner, with its date alongside", async () => {
    await renderPage()

    expect(screen.getByText("latest post")).toBeInTheDocument()

    expect(screen.getByRole("link", { name: "blog" })).toHaveAttribute(
      "href",
      "/blog"
    )
    const latest = requirePostBySlug(posts[0]?.slug ?? "")
    expect(screen.getByRole("link", { name: latest.slug })).toHaveAttribute(
      "href",
      latest.href
    )
    expect(
      screen.getByText(`· ${formatLongDate(latest.date)}`)
    ).toBeInTheDocument()
  })

  it("links to the professional linkedin profile on the homepage", async () => {
    await renderPage()

    const link = within(screen.getByRole("main")).getByRole("link", {
      name: "linkedin.com/in/fionapesch",
    })
    expect(link).toHaveAttribute(
      "href",
      "https://www.linkedin.com/in/fionapesch/"
    )
    expect(link).toHaveAttribute("rel", "me")
  })

  it("links to the canary route as a path, with its description alongside", async () => {
    await renderPage()

    const main = within(screen.getByRole("main"))
    const link = main.getByRole("link", { name: "/canary" })
    expect(link.getAttribute("href")).toBe("/canary")
    expect(
      main.getByText(
        `— signed statement, renewed at least every ${String(renewalWindowDays(canary.signedOn, canary.renewBy))} days`
      )
    ).toBeInTheDocument()
  })

  it("renders the directory listing's path link without an underline", async () => {
    await renderPage()

    const main = within(screen.getByRole("main"))
    const link = main.getByRole("link", { name: "/canary" })
    expect(link.className.split(" ")).toContain("no-underline")
  })

  it("publishes the fingerprint in full, in groups of four", async () => {
    await renderPage()

    const grouped = canary.fingerprint.replaceAll(/(.{4})(?=.)/g, "$1 ")
    expect(screen.getByText(grouped, { exact: false })).toBeInTheDocument()
  })

  it("lists every key the pinned policy names, with algorithm, fingerprint and certificate", async () => {
    await renderPage()

    const main = within(screen.getByRole("main"))
    const keys = signingKeys(loadAnchor().policy)
    const terms = [...document.querySelectorAll("main dt")].map(
      (term) => term.textContent
    )
    expect(terms).toEqual(expect.arrayContaining(keys.map((key) => key.role)))
    for (const key of keys) {
      expect(
        main.getByText(`fingerprint ${fingerprintSpoken(key.fingerprint)}`)
      ).toBeInTheDocument()
      expect(
        main.getByText(key.algorithmName, { exact: false })
      ).toBeInTheDocument()
      const name =
        key.role === "classical" ? "fiona.asc" : `${key.role} certificate`
      expect(main.getByRole("link", { name })).toHaveAttribute(
        "href",
        key.role === "classical" ? canary.publicKeyHref : key.certificate
      )
    }
  })

  it("links the pinned trust policy", async () => {
    await renderPage()

    const { policy } = loadAnchor()
    const href = policyPath(policy.epoch)
    expect(
      within(screen.getByRole("main")).getByRole("link", {
        name: href.slice(1),
      })
    ).toHaveAttribute("href", href)
  })

  it("gives the main region the id the skip link targets", async () => {
    await renderPage()

    expect(document.querySelector("main")?.id).toBe("main")
  })

  it("carries the footer's privacy and mail links", async () => {
    await renderPage()

    const footer = within(screen.getByRole("contentinfo"))
    expect(
      footer.getByRole("link", { name: "/privacy" }).getAttribute("href")
    ).toBe("/privacy")
    expect(
      footer.getByRole("link", { name: canary.email }).getAttribute("href")
    ).toBe(`mailto:${canary.email}`)
  })

  it("shows the site bar with the home entry current and cv, blog, canary listed", async () => {
    await renderPage()

    const home = screen.getByText("fiona.sm")
    expect(home.tagName.toLowerCase()).toBe("span")
    expect(home.getAttribute("aria-current")).toBe("page")

    const nav = within(
      screen.getByRole("navigation", { name: "path and directory listing" })
    )
    const entries = nav.getAllByRole("link")
    expect(entries.map((entry) => entry.textContent)).toEqual([
      "/cv",
      "/blog",
      "/canary",
    ])
    expect(entries[0]).toHaveAttribute("href", "/cv")
    expect(entries[1]).toHaveAttribute("href", "/blog")
    expect(entries[2]).toHaveAttribute("href", "/canary")
    expect(entries).toHaveLength(3)
  })

  it("describes the site and its owner in one structured data block", async () => {
    await renderPage()

    const blocks = document.querySelectorAll(
      'script[type="application/ld+json"]'
    )
    expect(blocks).toHaveLength(1)
    expect(JSON.parse(blocks[0]?.textContent ?? "")).toEqual(homeJsonLd())
  })

  it("claims in sameAs only profiles the page itself links", async () => {
    await renderPage()

    for (const profile of personSameAs) {
      expect(
        document.querySelector(`a[rel="me"][href="${profile}"]`)
      ).not.toBeNull()
    }
  })
})
