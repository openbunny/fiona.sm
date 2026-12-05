import type { ReactElement } from "react"

import type { IdentityRole, TrustPolicy } from "@/lib/pqc/policy"
import { algorithmNames } from "@/lib/pqc/policy"

type Requirement = {
  readonly role: IdentityRole
  readonly algorithm: string
  readonly form: string
  readonly verifiers: ReadonlyArray<string>
}

function form(role: IdentityRole, algorithm: string): string {
  if (role === "classical") return "the clearsignature inside the file"
  if (role === "hash-based") return "one detached signature"
  const parts = algorithm.split("+")
  return `one detached signature with ${String(parts.length)} parts, ${parts.join(" and ")}; every part must verify`
}

export function signatureRequirements(
  policy: TrustPolicy,
  artifactPath: string
): ReadonlyArray<Requirement> {
  const artifact = policy.artifacts.find(
    (candidate) => candidate.path === artifactPath
  )
  if (artifact === undefined) {
    throw new Error(`the policy names no artifact at ${artifactPath}`)
  }
  return artifact.signers.map((role) => {
    const identity = policy.identities.find(
      (candidate) => candidate.role === role
    )
    if (identity === undefined) {
      throw new Error(`the policy names no ${role} identity`)
    }
    const algorithm = (
      algorithmNames[identity.algorithm] ??
      `algorithm ${String(identity.algorithm)}`
    ).toLowerCase()
    return {
      role,
      algorithm,
      form: form(role, algorithm),
      verifiers: role === "classical" ? ["gpg"] : ["sqop", "rsopv"],
    }
  })
}

export function SignatureRequirements({
  policy,
  statementHref,
}: {
  readonly policy: TrustPolicy
  readonly statementHref: string
}): ReactElement {
  if (policy.phase === "legacy") {
    throw new Error("a legacy policy has no post-quantum requirement to show")
  }
  const requirements = signatureRequirements(policy, statementHref)
  const runs = requirements.reduce(
    (total, requirement) => total + requirement.verifiers.length,
    0
  )
  const file = statementHref.split("/").at(-1) ?? statementHref

  return (
    <figure className="mt-10 flex flex-col gap-4">
      <figcaption className="font-display text-[0.92rem] leading-[1.7] text-pretty">
        under the {policy.phase} policy, epoch {String(policy.epoch)},{" "}
        <code className="font-mono text-[0.85em]">{file}</code> needs{" "}
        <strong>{String(requirements.length)} signatures</strong>, checked in{" "}
        <strong>{String(runs)} verifier runs</strong>. all are required; a
        post-quantum signature counts only when both sqop and rsopv accept it.
      </figcaption>
      <dl className="flex flex-col border-t border-line">
        {requirements.map((requirement) => (
          <div
            key={requirement.role}
            className="grid grid-cols-1 gap-x-6 gap-y-1 border-b border-line py-3 sm:grid-cols-[8rem_minmax(0,1fr)]"
          >
            <dt className="font-sc text-[0.92rem] text-ink-deep">
              {requirement.role}
            </dt>
            <dd className="flex flex-col gap-1">
              <p className="font-mono text-[0.8rem]">{requirement.algorithm}</p>
              <p className="font-display text-[0.92rem] leading-[1.6] text-pretty">
                {requirement.form}. checked with{" "}
                {requirement.verifiers.map((verifier, index) => (
                  <span key={verifier}>
                    {index === 0 ? null : " and "}
                    <code className="font-mono text-[0.85em]">{verifier}</code>
                  </span>
                ))}
                .
              </p>
            </dd>
          </div>
        ))}
      </dl>
      <p className="font-display text-[0.92rem] leading-[1.7] text-pretty text-muted">
        these are not independent checks. the post-quantum signatures cover the
        whole published file, classical signature included, and every one of
        them rests on this site&apos;s origin unless you compare the policy
        sha-256 with one obtained elsewhere.
      </p>
      <p className="flex flex-wrap gap-x-6 font-mono text-[0.72rem]">
        <a href="#verify" className="link inline-flex min-h-6 items-center">
          classical check
        </a>
        <a
          href="#post-quantum"
          className="link inline-flex min-h-6 items-center"
        >
          post-quantum check
        </a>
      </p>
    </figure>
  )
}
