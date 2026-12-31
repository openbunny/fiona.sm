// cspell:ignore fionapesch
/** @vitest-environment jsdom */

import { screen, within } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import Page from "@/app/page"
import { posts } from "@/lib/blog/posts"
import { canary } from "@/lib/canary/canary"
import { fingerprintSpoken } from "@/lib/canary/fingerprint"
import { renewalWindowDays } from "@/lib/canary/renewal-progress"
import { formatShortDate } from "@/lib/iso-date"
import { loadAnchor } from "@/lib/pqc/anchor"
import { policyPath } from "@/lib/pqc/policy"
import { signingKeys } from "@/lib/pqc/signing-keys"
import { homeJsonLd, personSameAs } from "@/lib/site/structured-data"
import { renderHtml } from "@/tests/support/render-html"

afterEach(() => {
  document.body.innerHTML = ""
})

async function renderPage(): Promise<void> {
  document.body.innerHTML = await renderHtml(<Page />)
}

describe("Page (personal home)", () => {
  it("opens with the canary's display name as the main heading", async () => {
    await renderPage()

    const h1 = screen.getByRole("heading", { level: 1 })
    expect(h1.textContent).toBe(canary.displayName)
  })

  it("links the curriculum vitae text link directly to the canonical cv URL", async () => {
    await renderPage()

    const badge = screen.getByRole("link", { name: "Curriculum vitae" })
    expect(badge.getAttribute("href")).toBe("/cv")
    expect(badge.className.split(" ")).toContain("action")

    const h1 = screen.getByRole("heading", { level: 1 })
    expect(h1.closest("main")).not.toBeNull()
    expect(badge.closest("header")).toBe(h1.closest("header"))
  })

  it("links the latest listed post with its date and omits hidden posts", async () => {
    await renderPage()

    expect(screen.getByText("Latest post")).toBeInTheDocument()

    expect(screen.getByRole("link", { name: "Blog" })).toHaveAttribute(
      "href",
      "/blog"
    )
    const [latest] = posts
      .filter((post) => !post.hidden)
      .toSorted((a, b) => b.date.localeCompare(a.date))
    if (latest === undefined) throw new Error("Expected a listed banner post")
    for (const { hidden, href } of posts) {
      if (hidden) expect(document.querySelector(`a[href="${href}"]`)).toBeNull()
    }
    expect(screen.getByRole("link", { name: latest.title })).toHaveAttribute(
      "href",
      latest.href
    )
    expect(
      screen.getByText(`(${formatShortDate(latest.date)})`)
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

  it("links to the canary route, with its description alongside", async () => {
    await renderPage()

    const main = within(screen.getByRole("main"))
    const link = main.getByRole("link", { name: "Key canary" })
    expect(link.getAttribute("href")).toBe("/canary")
    expect(
      main.getByText(
        `— a signed statement, renewed at least every ${String(renewalWindowDays(canary.signedOn, canary.renewBy))} days`
      )
    ).toBeInTheDocument()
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
    expect(terms).toEqual(
      expect.arrayContaining(keys.map((key) => capitalized(key.role)))
    )
    for (const key of keys) {
      expect(
        main.getByText(`Fingerprint ${fingerprintSpoken(key.fingerprint)}`)
      ).toBeInTheDocument()
      expect(
        main.getByText(key.algorithmName, { exact: false })
      ).toBeInTheDocument()
      const name =
        key.role === "classical"
          ? "fiona.asc"
          : `${capitalized(key.role)} certificate`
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
      footer.getByRole("link", { name: "Privacy" }).getAttribute("href")
    ).toBe("/privacy")
    expect(
      footer.getByRole("link", { name: canary.email }).getAttribute("href")
    ).toBe(`mailto:${canary.email}`)
  })

  it("shows the site bar with the home entry current and cv, blog, canary listed", async () => {
    await renderPage()

    const nav = within(screen.getByRole("navigation", { name: "Site" }))
    const entries = nav.getAllByRole("link")
    expect(entries.map((entry) => entry.textContent)).toEqual([
      canary.displayName,
      "CV",
      "Blog",
      "Canary",
    ])
    expect(entries.map((entry) => entry.getAttribute("href"))).toEqual([
      "/",
      "/cv",
      "/blog",
      "/canary",
    ])
    expect(entries[0]).toHaveAttribute("aria-current", "page")
    for (const entry of entries.slice(1)) {
      expect(entry).not.toHaveAttribute("aria-current")
    }

    expect(
      screen.queryByRole("navigation", { name: "Path and directory listing" })
    ).toBeNull()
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

function capitalized(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}
