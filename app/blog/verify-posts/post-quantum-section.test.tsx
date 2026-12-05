/** @vitest-environment jsdom */

import { screen } from "@testing-library/react"
import { renderToReadableStream } from "react-dom/server"
import { afterEach, describe, expect, it } from "vitest"

import { PostQuantumSection } from "@/app/blog/verify-posts/post-quantum-section"
import { canary } from "@/lib/canary/canary"
import { loadAnchor, loadRoot } from "@/lib/pqc/anchor"
import {
  postQuantumSigners,
  postQuantumVerifySteps,
} from "@/lib/pqc/artifact-signatures"
import { policyPath, type TrustPolicy } from "@/lib/pqc/policy"

afterEach(() => {
  document.body.innerHTML = ""
})

async function render(policy: TrustPolicy): Promise<void> {
  const stream = await renderToReadableStream(
    <PostQuantumSection
      id="verify-post-quantum"
      number="3"
      manifestStep="2"
      policy={policy}
      origin={canary.siteOrigin}
      classicalFingerprint={canary.fingerprint}
    />
  )
  await stream.allReady
  document.body.innerHTML = await new Response(stream).text()
}

describe("PostQuantumSection", () => {
  it("states that nothing post-quantum signs the manifest under a legacy policy", async () => {
    await render(loadRoot().policy)

    expect(screen.getByText(/no post-quantum key signs it/u)).toBeTruthy()
    expect(screen.queryByRole("button")).toBeNull()
    expect(screen.queryByRole("link")).toBeNull()
  })

  it.runIf(loadAnchor().policy.phase !== "legacy")(
    "offers every command the pinned policy implies once activated",
    async () => {
      const { policy } = loadAnchor()
      await render(policy)

      const steps = postQuantumVerifySteps(
        canary.siteOrigin,
        canary.fingerprint,
        "/posts.asc",
        postQuantumSigners(policy, "/posts.asc")
      )
      expect(steps).toHaveLength(10)
      const labels = [...document.querySelectorAll("button")].map((button) =>
        button.getAttribute("aria-label")
      )
      expect(labels).toEqual(
        expect.arrayContaining(
          steps.map((step) => `copy command: ${step.command}`)
        )
      )
      expect(
        screen.getByRole("link", { name: "trust policy" })
      ).toHaveAttribute("href", policyPath(policy.epoch))
      expect(screen.getByRole("link", { name: "/canary" })).toHaveAttribute(
        "href",
        "/canary#post-quantum"
      )
      expect(screen.queryByText(/no post-quantum key signs it/u)).toBeNull()
    }
  )

  it("keeps its prose lowercase apart from quoted tool output", async () => {
    await render(loadAnchor().policy)

    for (const paragraph of document.querySelectorAll("p")) {
      const text = (paragraph.textContent ?? "").replaceAll(": OK.", "")
      expect(text).toBe(text.toLowerCase())
    }
  })
})
