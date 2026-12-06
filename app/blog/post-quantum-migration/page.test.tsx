/** @vitest-environment jsdom */

import { cleanup, screen } from "@testing-library/react"
import { renderToReadableStream } from "react-dom/server"
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest"

import { requirePostBySlug } from "@/lib/blog/posts"
import { POST_QUANTUM_MIGRATION_PLATE } from "@/lib/images/plates"
import * as anchor from "@/lib/pqc/anchor"
import { extractArticleText } from "@/lib/manifest/article-text"
import { readPolicyChain } from "@/lib/pqc/policy-chain"

const slug = "post-quantum-migration"

afterEach(() => {
  cleanup()
  document.body.innerHTML = ""
})

async function renderPost(): Promise<void> {
  const { default: PostQuantumMigrationPage } = await import("./page")
  const stream = await renderToReadableStream(await PostQuantumMigrationPage())
  await stream.allReady
  document.body.innerHTML = await new Response(stream).text()
}

beforeAll(async () => {
  await renderPost()
  document.body.innerHTML = ""
}, 30_000)

function articleText(): string {
  const article = document.querySelector("article")
  const copy = article?.cloneNode(true) as HTMLElement | undefined
  for (const formula of copy?.querySelectorAll(".math") ?? []) formula.remove()
  return copy?.textContent ?? ""
}

describe("PostQuantumMigrationPage", () => {
  it("opens with the registered title and date", async () => {
    await renderPost()
    const post = requirePostBySlug(slug)
    expect(
      screen.getByRole("heading", { level: 1, name: post.title })
    ).toBeTruthy()
    expect(document.querySelector("time")?.getAttribute("dateTime")).toBe(
      "2026-12-05"
    )
  })

  it("shows its own plate, animated with a static fallback", async () => {
    await renderPost()
    const html = document.body.innerHTML
    expect(html).toContain(POST_QUANTUM_MIGRATION_PLATE.animatedSrc)
    expect(html).toContain(POST_QUANTUM_MIGRATION_PLATE.staticSrc)
  })

  it("links every citation mark to a listed reference that links back", async () => {
    await renderPost()
    const marks = screen.getAllByRole("link", { name: /^\[\d+\]$/ })
    expect(marks.length).toBeGreaterThan(30)
    const numbers = [
      ...new Set(marks.map((mark) => Number(mark.textContent?.slice(1, -1)))),
    ]
    expect(numbers.toSorted((a, b) => a - b)).toEqual(
      numbers.map((_, index) => index + 1)
    )
    for (const mark of marks) {
      const target = mark.getAttribute("href")?.slice(1) ?? ""
      expect(document.getElementById(target)).not.toBeNull()
    }
    const references = document.querySelectorAll('li[id^="ref-"]')
    expect(references.length).toBe(numbers.length)
    for (const reference of references) {
      expect(
        reference.querySelectorAll(`a[href^="#cite-${reference.id.slice(4)}-"]`)
          .length
      ).toBeGreaterThan(0)
    }
  })

  it("cites the commits that landed and activated the policy", async () => {
    await renderPost()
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
    await renderPost()
    const before = extractArticleText(document.body.innerHTML)
    vi.spyOn(anchor, "readPin").mockReturnValue({
      epoch: 2,
      sha256: "ab".repeat(32),
    })
    await renderPost()
    expect(extractArticleText(document.body.innerHTML)).toBe(before)
  })

  it("draws the activation chain from the published policies", async () => {
    await renderPost()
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

  it("names the verifier floors at activation", async () => {
    await renderPost()
    const text = articleText().replaceAll(/\s+/gu, " ")
    expect(text).toContain("rpgp 0.21.1")
    expect(text).toContain("sequoia 2.5.1")
  })

  it("typesets its mathematics as svg named by its tex and keeps the prose lowercase", async () => {
    await renderPost()
    const article = document.querySelector("article")
    const formulas = article?.querySelectorAll(".math") ?? []
    expect(formulas.length).toBeGreaterThan(40)
    expect(article?.querySelectorAll("div.math").length).toBeGreaterThanOrEqual(
      14
    )
    for (const formula of formulas) {
      expect(formula.querySelector("svg > title")?.textContent).toBeTruthy()
    }
    expect(article?.querySelector("math")).toBeNull()
    const text = articleText()
    expect(text).toBe(text.toLowerCase())
    expect(text.trimEnd().endsWith("-f")).toBe(true)
  })

  it("links a reading guide outside the signed article to each section in order", async () => {
    await renderPost()
    const guide = document.querySelector('nav[aria-label="contents"]')
    expect(guide).not.toBeNull()
    expect(guide?.closest("article")).toBeNull()
    const targets = [...(guide?.querySelectorAll("a") ?? [])].map((link) =>
      link.getAttribute("href")?.slice(1)
    )
    const sections = [...document.querySelectorAll("article section > h2")]
    expect(sections.map((heading) => heading.id)).toEqual(targets)
    expect(targets.length).toBeGreaterThanOrEqual(8)
    for (const heading of sections) {
      expect(heading.textContent).toBe(heading.textContent?.toLowerCase())
    }
  })

  it("opens with which files epoch 1 covers before any formula", async () => {
    await renderPost()
    const lead = document.querySelector("article > p")
    const text = lead?.textContent?.replaceAll(/\s+/gu, " ") ?? ""
    for (const artifact of readPolicyChain(1)[1]?.policy.artifacts ?? []) {
      expect(text).toContain(artifact.path)
    }
    expect(text).toContain("ml-dsa-87+ed448 (algorithm 31)")
    expect(text).toContain("slh-dsa-shake-256s (algorithm 34)")
    expect(lead?.querySelector(".math")).toBeNull()
  })

  it("keeps the derivations in closed disclosures whose content is in the server html", async () => {
    await renderPost()
    const derivations = [
      ...document.querySelectorAll("article details"),
    ].filter((details) =>
      details
        .querySelector(":scope > summary")
        ?.textContent?.startsWith("derivation: ")
    )
    expect(derivations).toHaveLength(4)
    for (const details of derivations) {
      expect(details.hasAttribute("open")).toBe(false)
      expect(details.querySelectorAll("div.math").length).toBeGreaterThan(0)
    }
    const visible = articleText().replaceAll(/\s+/gu, " ")
    expect(visible).toContain(
      "fips 204 and fips 205 state these categories as claims, not proofs."
    )
    expect(visible).toContain("so a stolen key can still backdate")
  })

  it("keeps the material limitations outside every disclosure", async () => {
    await renderPost()
    for (const phrase of [
      "state these categories as claims, not proofs",
      "a missing tool, a version below rpgp",
      "my interop suite takes a real ml-dsa-87+ed448 signature",
      "rpgp 0.21.1, the newest release, still requires",
      "so an old signature replayed",
      "some limits remain",
    ]) {
      const holder = [...document.querySelectorAll("article p")].find((p) =>
        p.textContent?.replaceAll(/\s+/gu, " ").includes(phrase)
      )
      expect(holder, phrase).toBeDefined()
      expect(holder?.closest("details"), phrase).toBeNull()
    }
  })

  it("calls a composite one signature with two components, not two independent signatures", async () => {
    await renderPost()
    const text = articleText().replaceAll(/\s+/gu, " ")
    expect(text).toContain(
      "a composite signature is one openpgp signature that carries two component signatures"
    )
    expect(text).not.toContain("two independent signatures")
  })

  it("draws both figures from epoch 1 without success styling", async () => {
    await renderPost()
    const article = document.querySelector("article")
    expect(article?.querySelectorAll("figure")).toHaveLength(2)
    for (const figure of article?.querySelectorAll("figure") ?? []) {
      expect(figure.querySelector("[data-state]")).toBeNull()
      expect(figure.querySelector('[class*="sprout"]')).toBeNull()
    }
    expect(articleText()).toContain(
      "what epoch 1 requires of each protected file"
    )
  })
})
