import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { canary } from "@/lib/canary/canary"
import { archiveKeyName, listCanaryArchives } from "@/lib/canary/canary-history"
import { loadAnchor } from "@/lib/pqc/anchor"
import { policyPath } from "@/lib/pqc/policy"

export const dynamic = "force-static"

export function GET(): Response {
  const { policy, sha256 } = loadAnchor()
  const statementBytes = readFileSync(join(process.cwd(), "public/canary.asc"))

  const status = {
    schemaVersion: 1,
    statement: {
      path: canary.statementHref,
      sha256: createHash("sha256").update(statementBytes).digest("hex"),
      signedAt: canary.signedAt,
      renewBy: canary.renewBy,
      previousSha256: canary.previousStatementHash ?? null,
      moneroBlockHeight: canary.moneroBlockHeight,
      moneroBlockHash: canary.moneroBlockHash,
    },
    key: {
      path: canary.publicKeyHref,
      fingerprint: canary.fingerprint,
      algorithm: canary.algorithm,
    },
    policy: {
      epoch: policy.epoch,
      phase: policy.phase,
      sha256,
      path: policyPath(policy.epoch),
      issued: policy.issued,
      expires: policy.expires,
      predecessor: policy.predecessor,
      identities: policy.identities,
    },
    artifacts: policy.artifacts,
    archives: listCanaryArchives().map((archive) => ({
      path: archive.href,
      signedOn: archive.signedOn,
      key:
        archive.keyPath === undefined
          ? null
          : `/canary/${archiveKeyName(archive.signedOn)}`,
    })),
    verification: null,
    caveats: [
      "this file is generated at build time and is not signed; verify /canary.asc against /fiona.asc and the detached signatures the policy names before trusting any field",
      "a verifying signature does not make the statement current: compare renewBy with a clock you trust; this file deliberately carries no clock and no expired flag",
      "a first visit cannot detect an older, correctly signed copy of this site; detecting rollback needs remembered state or the policy digest obtained out of band",
      "verification is null because no verifier runs when this file is generated; the signed sources named above are the record",
    ],
  }

  return new Response(`${JSON.stringify(status, null, 2)}\n`, {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  })
}
