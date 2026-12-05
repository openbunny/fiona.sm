/** @vitest-environment jsdom */

import { cleanup, screen } from "@testing-library/react"
import { renderToReadableStream } from "react-dom/server"
import { afterEach, describe, expect, it } from "vitest"

import { requirePostBySlug } from "@/lib/blog/posts"
import { POST_QUANTUM_MIGRATION_PLATE } from "@/lib/images/plates"
import { loadAnchor } from "@/lib/pqc/anchor"
import { formatVersion, verifierFloors } from "@/lib/pqc/checker"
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

  it("states the epoch and digest the site pins", async () => {
    await renderPost()
    const pinned = loadAnchor()
    const text = articleText()
    expect(text).toContain(`epoch ${String(pinned.policy.epoch)}, sha-256`)
    expect(text.replaceAll(/\s+/gu, " ")).toContain(pinned.sha256)
    expect(text).toContain("is pinned on main in commit 5828a6d")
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

  it("names the same verifier floors in its prose as the gate enforces", async () => {
    await renderPost()
    const text = articleText().replaceAll(/\s+/gu, " ")
    expect(text).toContain(`rpgp ${formatVersion(verifierFloors.rpgp)}`)
    expect(text).toContain(`sequoia ${formatVersion(verifierFloors.sequoia)}`)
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
})
