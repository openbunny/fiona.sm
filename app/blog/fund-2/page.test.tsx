/** @vitest-environment jsdom */

import { beforeAll, describe, expect, it } from "vitest"

import { renderHtml } from "@/tests/support/render-html"

import Fund2Page from "./page"

function wordyPhrases(article: Element): string[] {
  const copy = article.cloneNode(true)
  if (!(copy instanceof Element)) throw new TypeError("Expected an article")
  for (const excluded of copy.querySelectorAll(
    "blockquote, q, cite, h1, h2, h3, h4, h5, h6, title, code, pre"
  ))
    excluded.remove()
  const phrase =
    /\b(?:less than|greater than|at least|at most|per year|approximately|in order to|it is worth noting that|due to the fact that|therefore|because|hence|thus|consequently)\b/giu
  return Array.from(
    copy.querySelectorAll(
      "p, li, figcaption, summary, text, .fund-2-loop > div, .fund-2-schematic"
    ),
    (block) =>
      (block.textContent ?? "")
        .replaceAll(/“[^”]*”|"[^"]*"/gu, "")
        .replaceAll(/\s+/gu, " ")
        .match(phrase) ?? []
  ).flat()
}

let page: Document

beforeAll(async () => {
  page = new DOMParser().parseFromString(
    await renderHtml(<Fund2Page />),
    "text/html"
  )
})

describe("Fund2Page", () => {
  it("flags long forms only in article prose", () => {
    const planted = new DOMParser().parseFromString(
      "<article><h2>At most</h2><p><q>per year</q> “approximately” <cite>Thus</cite> Less <em>than</em> 4h.</p><blockquote><p>Because</p></blockquote></article>",
      "text/html"
    )
    expect(wordyPhrases(planted.body)).toEqual(["Less than"])
    expect(wordyPhrases(page.querySelector("article") ?? page.body)).toEqual([])
  })

  it("defines symbols in place and keeps both derivations in the article", () => {
    const links = page.querySelectorAll<HTMLButtonElement>(
      "article button[data-meaning]"
    )
    expect(links.length).toBeGreaterThan(20)
    for (const link of links) {
      expect(
        page
          .getElementById(link.getAttribute("aria-describedby") ?? "")
          ?.querySelector("svg")
      ).toBeTruthy()
      const popup = page.getElementById(
        link.getAttribute("popovertarget") ?? ""
      )
      expect(popup?.getAttribute("data-definition")).toBe(
        link.getAttribute("data-meaning")
      )
      expect(popup?.getAttribute("popover")).toBe("auto")
    }
    expect(page.querySelectorAll("article details > summary")).toHaveLength(2)
    expect(page.querySelector("article details p")?.textContent).toContain(
      "common additive move"
    )
    const rule = page
      .querySelector("article #entry-rule svg")
      ?.getAttribute("aria-label")
    expect(rule).toContain(String.raw`\iff`)
    expect(rule).toContain("b_{t-i}=e")
    expect(rule).not.toContain("o_{t-i}=e")
  })
  it("orders the sources by first citation and resolves every citation", () => {
    const markers = page.querySelectorAll<HTMLAnchorElement>(
      'article a[href^="#ref-"]'
    )
    const citations = Array.from(markers, (a) => a.hash.slice(1))
    const entries = Array.from(
      page.querySelectorAll("#references li"),
      (ref) => ref.id
    )
    expect(entries).toHaveLength(84)
    expect(entries).toEqual([...new Set(citations)])
    expect(
      page.querySelectorAll('#references a[href^="https://"]')
    ).toHaveLength(74)
    expect(entries).toEqual(
      expect.arrayContaining([
        "ref-overview",
        "ref-execution",
        "ref-r0",
        "ref-cost",
        "ref-selection",
        "ref-replay",
        "ref-capacity",
        "ref-operations",
        "ref-forecasts",
        "ref-alternatives",
      ])
    )
    const returnLinks = new Set(
      Array.from(
        page.querySelectorAll<HTMLAnchorElement>(
          '#references li a[href^="#cite-"]'
        ),
        (a) => a.closest("li")?.id + a.hash
      )
    )
    for (const cite of markers) {
      expect(returnLinks.has(cite.hash.slice(1) + "#" + cite.id)).toBe(true)
    }
  })

  it("renders the equations and distinguishes the hourly and minute samples", () => {
    expect(page.querySelectorAll("article div.math > svg")).toHaveLength(66)
    expect(page.querySelector("article [data-mml-node=merror]")).toBeNull()
    const text = page
      .querySelector("article")
      ?.textContent?.replaceAll(/\s+/g, " ")
    for (const phrase of [
      "with >720",
      "attempts reduce-only",
      "BTC close",
      "posts a reduce-only",
    ])
      expect(text).toContain(phrase)
    expect(text).toContain("FUND 2 scans 9 venues")
    expect(text).toContain("The allocator can match 1 long to several shorts")
    expect(text).toContain("max_positions = 1")
    expect(text).toContain("max_slices = 1")
    expect(text).toContain("The operator sets the USD target per leg")
    expect(text).toContain("paper caps the venue margin proxy")
    expect(
      Array.from(
        page.querySelectorAll("article li > strong:first-child"),
        (label) => label.textContent
      )
    ).toEqual(
      expect.arrayContaining(["Brackets.", "Portfolios.", "Daily equity."])
    )
    expect(text).toContain("It omits covariance even between routes")
    expect(text).toContain("It measures neither fills nor crash losses")
    expect(text).toContain("Selling all of A would leave one coin short")
    expect(text).toContain("10.69% annualized before the crash charge")
    expect(text).toContain("The raw increment earns 2.34%/yr")
    expect(text).toContain("6.37%/yr on the left")
    expect(text).toContain("4.80%/yr on the right")
    expect(text).toContain("Reject the whole remainder")
    expect(text).toContain("fixed half-lives")
    expect(text).toContain("The replay starts at liquidation")
    expect(text).toContain("The diagnostic charges reversals after solving")
    expect(text).toContain("None meets the 15min budget")
    expect(text).toMatch(/median loss.*6\.69%.*6\.83%.*41,317/u)
    expect(text).toMatch(/At loss.*24\.45%.*−2\.58%.*26,594/u)
    expect(text).toMatch(/Bills compound monthly.*37,460/u)
    expect(text).toContain(
      "Neither wealth path corresponds to a simulated portfolio"
    )
    expect(text).toContain("427h and lost 1.47% net")
    expect(text).toContain("Scan age >600 seconds (s)")
    expect(text).toContain("projected carry over the closure is ≥1%")
    expect(text).toContain("1–23 hourly")
    expect(text).toContain("16,397 unmasked changes")
    expect(text).toContain("merges consecutive hits <4h apart")
    expect(text).toContain("519/924 splits")
    expect(text).toContain("0, 2, 19 and 39 meet the 3min budget")
    expect(text).toContain("across ≥20 symbols")
    expect(text).not.toMatch(/\bTables? \d/u)
    expect(text).toContain("259 never-late and 257 always-late states")
    expect(text).toContain("All return estimates cover pairs.")
    expect(text).toContain("positive logged equity")
    expect(text).toContain(
      "At capacity the frozen policy would close the weakest holding that has reached its minimum hold only if the leader matched the saved route. This switch cannot fire."
    )
    expect(text).toContain("saved the route that filled the last slot")
    expect(text).toContain("A scan while full saves none.")
    expect(text).toContain("Rank → test entry (1)")
    expect(text).toContain("maximum of 1 common step")
    expect(text).toContain("A maximum quote below the largest minimum notional")
    expect(text).toContain("no active drawdown pause")
    expect(text).toContain("their labels can extend beyond it")
    expect(text).toContain("different clocks and populations")
    expect(text).toContain("3.61 pp/yr with standard error 4.22 pp/yr")
    expect(text).toContain("With inverse-capital weights")
    expect(text).toContain(
      "uncapped always-late portfolios rerun with Extended and Pacifica data"
    )
    expect(text).toContain(
      "logs permit account reconstruction for 17 of 28 runs"
    )
    expect(text).toContain("The engine never retries a placement.")
    expect(text).toContain(
      "It never replenishes trading equity in this projection."
    )
  })

  it("distinguishes fitted inputs and the conclusion from live results", () => {
    const text = page
      .querySelector("article")
      ?.textContent?.replaceAll(/\s+/g, " ")
    expect(text).toContain("The reason for the difference is unresolved")
    expect(text).toContain("Selected settings are withheld.")
    expect(text).toMatch(/19 (?:markets|order books)/u)
    expect(text).toContain("an in-sample search choice")
    expect(text).toContain("No trained classifier decides whether to trade")
    for (const tex of [
      String.raw`\hat\theta`,
      String.raw`\theta^\star`,
      String.raw`e\in\mathcal E_t`,
      String.raw`n_v^{\rm leg}`,
      String.raw`d=2^{-60n/h_{\rm vol}}`,
      String.raw`h_{\rm vol}`,
      String.raw`v_Y=n^{-1}\sum_{i=1}^n(Y_i-\bar Y)^2`,
      String.raw`v_Y>0`,
    ]) {
      expect(
        Array.from(page.querySelectorAll("article .math svg"), (svg) =>
          svg.getAttribute("aria-label")
        )
      ).toContain(tex)
    }
    expect(page.querySelector("#conclusion")).toBeTruthy()
    expect(text).toContain(
      "Independent stress events are needed to test the loss budget"
    )
  })

  it("sets the reference policy as a math symbol throughout", () => {
    expect(page.querySelector("article")?.textContent).not.toMatch(
      /\bR[0o₀]\b/u
    )
    for (const context of ["p", "figcaption"]) {
      expect(
        page.querySelector(
          "article " + context + ' .math > svg[aria-label="R_0"]'
        )
      ).toBeTruthy()
    }
  })

  it("presents results in context with eight native figures", () => {
    expect(page.querySelectorAll("article table")).toHaveLength(0)
    expect(page.querySelector("article figure img")).toBeNull()
    const diagrams = page.querySelectorAll("article figure .fund-2-schematic")
    expect(diagrams).toHaveLength(3)
    expect(diagrams[0]?.textContent).toContain("−1.02")
    expect(diagrams[0]?.textContent).toContain("+19.52")
    expect(diagrams[0]?.textContent).toContain("+19.54")
    expect(diagrams[1]?.textContent).toContain(
      "Loss of B alone leaves +1\u00a0coin"
    )
    expect(diagrams[1]?.textContent).toContain("≤72 ordered pairs per ticker")
    expect(diagrams[1]?.textContent).toContain("3 venues with order access")
    expect(diagrams[1]?.textContent).toContain("Operator approval")
    expect(diagrams[1]?.textContent).toContain("send IOC hedge")
    expect(diagrams[1]?.textContent).toContain(
      "Exit → unwind all remaining legs"
    )
    expect(diagrams[2]?.textContent).toContain(
      "Exit pair with lowest local closing PnL, retest"
    )
    const plots = page.querySelectorAll(
      "article figure .fund-2-plot svg[role=img]"
    )
    expect(
      Array.from(plots, (plot) => plot.getAttribute("aria-label"))
    ).toEqual([
      expect.stringContaining("13 of 14 paired portfolios"),
      expect.stringContaining("Median returns in % of K/yr"),
      expect.stringContaining("15min"),
      expect.stringContaining("685d"),
      expect.stringContaining("drawdown"),
      expect.stringContaining("16 sizes"),
    ])
    expect(
      Array.from(plots, (plot) => plot.querySelectorAll("title").length)
    ).toEqual([14, 0, 4, 0, 0, 16])
    expect(page.querySelector(".fund-2-key")?.textContent).toContain(
      "Never late · Always late"
    )
    const frequency = plots[1]
    expect(frequency?.querySelectorAll("circle")).toHaveLength(8)
    expect(frequency?.querySelectorAll("rect")).toHaveLength(8)
    expect(frequency?.getAttribute("aria-label")).toContain(
      "0.53 events/yr, Original inputs, 5.92% always late and 12.48% never late."
    )
    expect(frequency?.getAttribute("aria-label")).toContain(
      "0.86 events/yr, Extended inputs, −0.17% always late and 11.31% never late."
    )
    expect(frequency?.textContent).toContain("−0.17")
    expect(plots[2]?.textContent).toContain("3min 2.99%, 15min 7.44%")
    expect(plots[2]?.querySelectorAll("line[stroke-dasharray]")).toHaveLength(2)
    expect(plots[5]?.textContent).toContain("Bills + 4\u00a0pp")
    expect(plots[5]?.querySelectorAll("line[stroke-dasharray]")).toHaveLength(1)
    expect(plots[5]?.textContent).toContain(
      "30,000\u00a0USD, mean 10.69%, range 9.59 to 11.48%"
    )
  })
})
