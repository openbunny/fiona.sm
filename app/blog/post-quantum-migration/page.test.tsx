/** @vitest-environment jsdom */

import { cleanup, screen } from "@testing-library/react"
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"

import * as anchor from "@/lib/pqc/anchor"
import { extractArticleText } from "@/lib/manifest/article-text"
import { readPolicyChain } from "@/lib/pqc/policy-chain"
import { renderHtml } from "@/tests/support/render-html"

import PostQuantumMigrationPage from "./page"

let html = ""

beforeAll(async () => {
  html = await renderHtml(await PostQuantumMigrationPage())
}, 30_000)

beforeEach(() => {
  document.body.innerHTML = html
})

afterEach(() => {
  cleanup()
  document.body.innerHTML = ""
})

function articleText(): string {
  const article = document.querySelector("article")
  const copy = article?.cloneNode(true) as HTMLElement | undefined
  for (const formula of copy?.querySelectorAll(".math") ?? []) formula.remove()
  return copy?.textContent ?? ""
}

describe("PostQuantumMigrationPage", () => {
  it("numbers its citations contiguously, one listed reference per number", () => {
    const marks = screen.getAllByRole("link", { name: /^\[\d+\]$/ })
    expect(marks.length).toBeGreaterThan(30)
    const numbers = [
      ...new Set(marks.map((mark) => Number(mark.textContent?.slice(1, -1)))),
    ]
    expect(numbers.toSorted((a, b) => a - b)).toEqual(
      numbers.map((_, index) => index + 1)
    )
    expect(document.querySelectorAll('li[id^="ref-"]').length).toBe(
      numbers.length
    )
  })

  it("cites the commits that landed and activated the policy", () => {
    for (const [id, sha] of [
      ["commit-policy", "03b00bd"],
      ["commit-ci", "0653ef7"],
      ["commit-activation", "5828a6d"],
    ] as const) {
      const link = document.querySelector(`#ref-${id} a[href*="/commit/"]`)
      expect(link?.getAttribute("href")).toBe(
        `https://github.com/openbunny/fiona.sm/commit/${sha}`
      )
    }
  })

  it("renders the signed activation revision after the active pin advances", async () => {
    vi.spyOn(anchor, "readPin").mockReturnValue({
      epoch: 2,
      sha256: "ab".repeat(32),
    })
    expect(
      extractArticleText(await renderHtml(await PostQuantumMigrationPage()))
    ).toBe(extractArticleText(html))
  })

  it("draws the activation chain from the published policies", () => {
    const text = articleText()
    for (const link of readPolicyChain(1)) {
      expect(text).toContain(link.sha256.slice(0, 16))
      for (const identity of link.policy.identities) {
        expect(text).toContain(identity.fingerprint.slice(0, 8))
      }
    }
    for (const artifact of readPolicyChain(1)[1]?.policy.artifacts ?? []) {
      expect(text).toContain(artifact.path)
    }
  })

  it("names the verifier floors at activation", () => {
    const text = articleText().replaceAll(/\s+/gu, " ")
    expect(text).toContain("rPGP 0.21.1")
    expect(text).toContain("Sequoia 2.5.1")
  })

  it("typesets its mathematics as svg named by its tex and starts each paragraph outside a sentence in capitals", () => {
    const article = document.querySelector("article")
    const formulas = article?.querySelectorAll(".math") ?? []
    expect(formulas.length).toBeGreaterThan(40)
    expect(article?.querySelectorAll("div.math").length).toBeGreaterThanOrEqual(
      14
    )
    for (const formula of formulas) {
      expect(
        formula.querySelector("svg")?.getAttribute("aria-label")
      ).toBeTruthy()
    }
    expect(article?.querySelector("math")).toBeNull()
    for (const paragraph of document.querySelectorAll(
      "article > p, article section > p:first-of-type"
    )) {
      expect(paragraph.textContent?.trimStart()).not.toMatch(/^[a-z]/u)
    }
  })

  it("links a reading guide outside the signed article to each section in order", () => {
    const guide = document.querySelector('nav[aria-label="Contents"]')
    expect(guide).not.toBeNull()
    expect(guide?.closest("article")).toBeNull()
    const targets = [...(guide?.querySelectorAll("a") ?? [])].map((link) =>
      link.getAttribute("href")?.slice(1)
    )
    const sections = [...document.querySelectorAll("article section > h2")]
    expect(sections.map((heading) => heading.id)).toEqual(targets)
    expect(targets.length).toBeGreaterThanOrEqual(8)
    for (const [index, heading] of sections.entries()) {
      const number = heading.querySelector('[aria-hidden="true"]')
      expect(number?.textContent).toBe(`${String(index + 1)}.`)
      expect(heading.textContent?.slice(number?.textContent?.length)).toMatch(
        /^[A-Z][^A-Z]*$/u
      )
    }
  })

  it("opens with which files epoch 1 covers before any formula", () => {
    const lead = document.querySelector("article > p")
    const text = lead?.textContent?.replaceAll(/\s+/gu, " ") ?? ""
    for (const artifact of readPolicyChain(1)[1]?.policy.artifacts ?? []) {
      expect(text).toContain(artifact.path)
    }
    expect(text).toContain("ML-DSA-87+Ed448 (algorithm 31)")
    expect(text).toContain("SLH-DSA-SHAKE-256s (algorithm 34)")
    expect(lead?.querySelector(".math")).toBeNull()
  })

  it("keeps the derivations in closed disclosures whose content is in the server html", () => {
    const derivations = [
      ...document.querySelectorAll("article details"),
    ].filter((details) =>
      details
        .querySelector(":scope > summary")
        ?.textContent?.startsWith("Derivation: ")
    )
    expect(derivations).toHaveLength(4)
    for (const details of derivations) {
      expect(details.hasAttribute("open")).toBe(false)
      expect(details.querySelectorAll("div.math").length).toBeGreaterThan(0)
    }
    const visible = articleText().replaceAll(/\s+/gu, " ")
    expect(visible).toContain(
      "FIPS 204 and FIPS 205 state these categories as claims, not proofs."
    )
    expect(visible).toContain("so a stolen key can still backdate")
  })

  it("keeps the material limitations outside every disclosure", () => {
    for (const phrase of [
      "state these categories as claims, not proofs",
      "A missing tool, a version below rPGP",
      "My interop suite now takes a real ML-DSA-87+Ed448 signature",
      "The lockfile now holds rpgpie-sop 0.14.1, pgp 0.23.1 and",
      "so an old signature replayed",
      "Some limits remain",
    ]) {
      const holder = [...document.querySelectorAll("article p")].find((p) =>
        p.textContent?.replaceAll(/\s+/gu, " ").includes(phrase)
      )
      expect(holder, phrase).toBeDefined()
      expect(holder?.closest("details"), phrase).toBeNull()
    }
  })

  it("calls a composite one signature with two components, not two independent signatures", () => {
    const text = articleText().replaceAll(/\s+/gu, " ")
    expect(text).toContain(
      "A composite signature is one OpenPGP signature that carries two component signatures"
    )
    expect(text).not.toContain("two independent signatures")
  })

  it("draws both figures from epoch 1 without success styling", () => {
    const article = document.querySelector("article")
    expect(article?.querySelectorAll("figure")).toHaveLength(2)
    for (const figure of article?.querySelectorAll("figure") ?? []) {
      expect(figure.querySelector("[data-state]")).toBeNull()
      expect(figure.querySelector('[class*="sprout"]')).toBeNull()
    }
    expect(articleText()).toContain(
      "What epoch 1 requires of each protected file"
    )
  })
})
