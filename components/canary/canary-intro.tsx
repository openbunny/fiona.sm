import type { ReactElement } from "react"

import { proseClass } from "@/components/prose"
import { loadAnchor } from "@/lib/pqc/anchor"
import { postQuantumSummary } from "@/lib/pqc/summary"

export function CanaryIntro(): ReactElement {
  const anchor = loadAnchor()
  const signers =
    anchor.policy.phase === "legacy"
      ? "key whose fingerprint appears"
      : "keys whose fingerprints appear"
  return (
    <>
      <p className={`mt-12 ${proseClass}`}>
        This page is a cryptographic canary. The statement below is{" "}
        <strong>signed</strong> with the {signers} above. If verification fails,
        the displayed page is not what was signed: treat it as{" "}
        <strong>tampered with</strong>. A missed renewal is a different thing.
        It means the statement no longer speaks for today, not that a key is
        known to be compromised.
      </p>
      <p className={`mt-6 ${proseClass}`}>
        The statement carries <strong>five</strong> numbered clauses. They are
        the whole of what is being asserted, so read them rather than the date
        alone: a clause that is missing, reordered, or altered in a later
        statement is itself the signal, and it will arrive under a signature
        that verifies and a renewal that is on time.
      </p>
      <p className={`mt-6 ${proseClass}`}>
        {postQuantumSummary(anchor.policy, anchor.sha256).note}
      </p>
    </>
  )
}
