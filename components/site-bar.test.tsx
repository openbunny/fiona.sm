/** @vitest-environment jsdom */

import { cleanup, render, screen, within } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { SiteBar } from "@/components/site-bar"
import { postsLatestFirst } from "@/lib/blog/posts"
import { formatLongDate } from "@/lib/iso-date"

afterEach(() => {
  cleanup()
})

function siteNav(): HTMLElement {
  return screen.getByRole("navigation", { name: "Site" })
}

function pathNav(): HTMLElement | null {
  return screen.queryByRole("navigation", {
    name: "Path and directory listing",
  })
}

describe("SiteBar's site navigation", () => {
  it("links the name home and lists the CV, the blog and the canary, in that order", () => {
    render(<SiteBar route="/privacy" />)

    const links = within(siteNav()).getAllByRole("link")
    expect(
      links.map((link) => [link.textContent, link.getAttribute("href")])
    ).toEqual([
      ["Fiona", "/"],
      ["CV", "/cv"],
      ["Blog", "/blog"],
      ["Canary", "/canary"],
    ])
  })

  it("marks the name current on the home page and nothing else", () => {
    render(<SiteBar route="/" />)

    const current = within(siteNav())
      .getAllByRole("link")
      .filter((link) => link.getAttribute("aria-current") === "page")
    expect(current.map((link) => link.textContent)).toEqual(["Fiona"])
  })

  it("marks a section current only on its own page", () => {
    render(<SiteBar route="/blog" />)

    expect(
      within(siteNav()).getByRole("link", { name: "Blog" })
    ).toHaveAttribute("aria-current", "page")
  })

  it("underlines the section a nested page belongs to without calling it current", () => {
    render(<SiteBar route="/blog/tickerbox-cli" />)

    const blog = within(siteNav()).getByRole("link", { name: "Blog" })
    expect(blog).not.toHaveAttribute("aria-current")
    expect(blog.className.split(" ")).toContain("underline")
  })

  it("hides the mark beside the name from assistive technology", () => {
    render(<SiteBar route="/" />)

    const mark = within(siteNav())
      .getByRole("link", { name: "Fiona" })
      .querySelector("svg")
    expect(mark).toHaveAttribute("aria-hidden", "true")
  })
})

describe("SiteBar's path listing", () => {
  it("is absent on the home page", () => {
    render(<SiteBar route="/" />)

    expect(pathNav()).toBeNull()
  })

  it("links fiona.sm and marks canary current, with canary's four files", () => {
    render(<SiteBar route="/canary" />)

    const nav = pathNav()
    expect(nav).not.toBeNull()
    if (nav === null) return
    expect(within(nav).getByRole("link", { name: "fiona.sm" })).toHaveAttribute(
      "href",
      "/"
    )
    expect(within(nav).getByText("canary")).toHaveAttribute(
      "aria-current",
      "page"
    )
    expect(
      within(nav)
        .getAllByRole("link")
        .slice(1)
        .map((link) => link.getAttribute("href"))
    ).toEqual([
      "/canary.asc",
      "/fiona.asc",
      "/.well-known/security.txt",
      "/llms.txt",
    ])
  })

  it("links a post's ancestors and lists no files beside it", () => {
    render(<SiteBar route="/blog/tickerbox-cli" />)

    const nav = pathNav()
    expect(nav).not.toBeNull()
    if (nav === null) return
    expect(
      within(nav)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href"))
    ).toEqual(["/", "/blog"])
    expect(within(nav).getByText("tickerbox-cli")).toHaveAttribute(
      "aria-current",
      "page"
    )
  })

  it("renders the path with no whitespace between segments", () => {
    render(<SiteBar route="/blog/page/2" />)

    expect(pathNav()?.querySelector("p")?.textContent).toBe("fiona.sm/blog/p2")
  })

  it("lists only the verify-posts file on /blog, never a post", () => {
    render(<SiteBar route="/blog" />)

    const nav = pathNav()
    if (nav === null) throw new Error("no path listing on /blog")
    expect(
      within(nav)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href"))
    ).toEqual(["/", "/blog/verify-posts"])
  })
})

describe("SiteBar's latest-post banner", () => {
  const [latest, second] = postsLatestFirst()

  it("links the latest post by title, with its date, outside both navigations", () => {
    if (latest === undefined) throw new Error("no posts published")
    render(<SiteBar route="/" />)

    const link = screen.getByRole("link", { name: latest.title })
    expect(link).toHaveAttribute("href", latest.href)
    const banner = link.closest("p")
    expect(banner?.closest("nav")).toBeNull()
    expect(banner?.textContent).toContain("Latest post")
    expect(banner?.textContent).toContain(formatLongDate(latest.date))
  })

  it("shows the second latest post on the latest post's own page", () => {
    if (latest === undefined || second === undefined) {
      throw new Error("fewer than two posts published")
    }
    render(<SiteBar route={latest.href} />)

    expect(screen.getByRole("link", { name: second.title })).toHaveAttribute(
      "href",
      second.href
    )
    expect(screen.getByText("Second latest post")).toBeTruthy()
  })

  it("sits on the wash ground between 1px rules", () => {
    render(<SiteBar route="/" />)

    const banner = screen.getByText("Latest post").closest("p")
    expect(banner?.className.split(" ")).toEqual(
      expect.arrayContaining(["bg-ink-wash", "border-b", "border-line"])
    )
  })
})
