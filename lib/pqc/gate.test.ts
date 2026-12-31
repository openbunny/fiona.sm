import { describe, expect, it, vi } from "vitest"

import { posts, requirePostBySlug } from "@/lib/blog/posts"
import { loadAnchor } from "@/lib/pqc/anchor"
import { sopChecker } from "@/lib/pqc/checker"
import * as evaluation from "@/lib/pqc/evaluate"
import { runGate } from "@/lib/pqc/gate"

describe("release gate", () => {
  it("requires the proof for a hidden post in the article registry", async () => {
    const post = requirePostBySlug("coding-agent-harness")
    const hidden = posts.filter(
      (candidate) => candidate === post || candidate.hidden
    )
    const anchor = loadAnchor()
    const finding = {
      severity: "error",
      code: "ARTIFACT_MISSING",
      subject: `/posts/${post.slug}/proof.asc`,
      detail: "Missing fixture proof",
    } as const
    const verify = vi
      .spyOn(evaluation, "evaluate")
      .mockImplementation(({ hiddenArticles }) => {
        const missing = hiddenArticles?.some(({ slug }) => slug === post.slug)
        return Promise.resolve({
          status: missing ? "failed" : "authenticated",
          epoch: anchor.policy.epoch,
          phase: anchor.policy.phase,
          policySha256: anchor.sha256,
          localHistory: "first-observation",
          externalWitness: null,
          policyValidity: "valid",
          artifactChecks: {},
          findings: missing ? [finding] : [],
          nextState: undefined,
        })
      })
    Object.defineProperty(post, "hidden", { configurable: true, value: true })
    try {
      expect(
        await runGate(
          "public",
          anchor,
          sopChecker(),
          new Date(anchor.policy.issued)
        )
      ).toMatchObject({ ok: false, findings: [finding] })
      expect(verify).toHaveBeenCalledWith(
        expect.objectContaining({ hiddenArticles: hidden })
      )
    } finally {
      Reflect.deleteProperty(post, "hidden")
    }
  })
})
