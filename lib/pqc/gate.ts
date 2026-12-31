import { lstat } from "node:fs/promises"
import { join } from "node:path"

import { posts } from "@/lib/blog/posts"
import { type Evaluation, evaluate } from "@/lib/pqc/evaluate"
import type { ParsedPolicy } from "@/lib/pqc/policy"
import { policyPath } from "@/lib/pqc/policy"
import { localSite } from "@/lib/pqc/site"
import type { Checker, Finding } from "@/lib/pqc/verifier-types"
import { isMissingFile } from "@/lib/missing-file"

export type GateResult = {
  readonly ok: boolean
  readonly phase: ParsedPolicy["policy"]["phase"]
  readonly epoch: number
  readonly findings: readonly Finding[]
}

async function exists(path: string): Promise<boolean> {
  try {
    await lstat(path)
    return true
  } catch (error) {
    if (isMissingFile(error)) return false
    throw error
  }
}

export async function runGate(
  siteDir: string,
  anchor: ParsedPolicy,
  checker: Checker,
  now: Date,
  root: ParsedPolicy = anchor
): Promise<GateResult> {
  const { epoch, phase } = anchor.policy
  if (phase === "legacy") {
    const published = await exists(join(siteDir, "crypto"))
    return {
      ok: !published,
      phase,
      epoch,
      findings: published
        ? [
            {
              code: "NOT_YET_ACTIVE",
              severity: "error",
              subject: "/crypto",
              detail:
                "post-quantum artifacts are present while the pinned policy is legacy; an interrupted `pqc ceremony finalize` leaves this state, and rerunning it completes the anchor and the pin",
            },
          ]
        : [],
    }
  }
  const reader = localSite(siteDir)
  const published = await reader.read(policyPath(epoch))
  const findings: Finding[] = []
  if (!published || Buffer.compare(published, anchor.bytes) !== 0) {
    findings.push({
      code: "POLICY_FORK",
      severity: "error",
      subject: policyPath(epoch),
      detail: published
        ? "the export does not publish the pinned policy byte for byte"
        : "the pinned policy is not in the export; `pqc ceremony finalize` promotes it into public/",
    })
  }
  const result: Evaluation = await evaluate({
    anchor: root,
    reader,
    checker,
    now,
    hiddenArticles: posts.filter((post) => post.hidden),
  })
  findings.push(...result.findings)
  if (result.epoch !== epoch || result.policySha256 !== anchor.sha256) {
    findings.push({
      code: "POLICY_FORK",
      severity: "error",
      subject: policyPath(epoch),
      detail: `the chain from epoch ${root.policy.epoch} ends at epoch ${result.epoch}, not at the pinned policy`,
    })
  }
  return {
    ok:
      findings.every((f) => f.severity !== "error") &&
      result.status === "authenticated",
    phase,
    epoch,
    findings,
  }
}
