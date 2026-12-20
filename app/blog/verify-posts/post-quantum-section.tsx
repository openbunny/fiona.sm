import Link from "next/link"
import type { ReactElement } from "react"

import { BandSection } from "@/components/band-section"
import { CommandBlock } from "@/components/command-block"
import { proseClass } from "@/components/prose"
import {
  postQuantumSigners,
  postQuantumVerifySteps,
} from "@/lib/pqc/artifact-signatures"
import { policyPath, type TrustPolicy } from "@/lib/pqc/policy"

export function PostQuantumSection(props: {
  readonly id: string
  readonly number: string
  readonly manifestStep: string
  readonly policy: TrustPolicy
  readonly origin: string
  readonly classicalFingerprint: string
}): ReactElement {
  const { id, number, manifestStep, policy } = props
  const signers = postQuantumSigners(policy, "/posts.asc")
  if (signers.length === 0) {
    return (
      <BandSection id={id} number={number} heading="Post-quantum signatures">
        <p className={proseClass}>
          The pinned trust policy is in its {policy.phase} phase:{" "}
          <code>/posts.asc</code> carries only its classical Ed25519 signature,
          and no post-quantum key signs it.
        </p>
      </BandSection>
    )
  }
  const policyHref = policyPath(policy.epoch)
  return (
    <CommandBlock
      id={id}
      number={number}
      title="Verify the post-quantum signatures"
      steps={postQuantumVerifySteps(
        props.origin,
        props.classicalFingerprint,
        "/posts.asc",
        signers
      )}
      copyAll
      lead={
        <>
          <p className={proseClass}>
            Two post-quantum keys also sign <code>/posts.asc</code>, each with a
            detached signature over its exact bytes, clearsign wrapper included:{" "}
            {signers.map((signer) => signer.algorithm).join(" and ")}, as the{" "}
            <Link href={policyHref} className="link">
              trust policy
            </Link>{" "}
            for epoch {policy.epoch} ({policy.phase} phase) requires. For a
            verifier that requires both, as the policy does, they stay
            unforgeable if a quantum computer breaks Ed25519, as long as ML-DSA
            or SLH-DSA holds; checking the Ed25519 signature alone gains nothing
            from them. They add to step {manifestStep}&apos;s classical check
            and do not replace it. Run these commands in the directory where
            step {manifestStep} saved <code>posts.asc</code>.
          </p>
          <p className={proseClass}>
            The keys, signatures, and policy are served by this site, the same
            origin as the manifest, so whoever controls the site can replace
            them together. The SHA-256 check below proves only that a
            certificate matches this site&apos;s policy. To check the policy
            itself against a digest you authenticated independently of this
            site, follow the trust-policy check on{" "}
            <Link href="/canary#post-quantum" className="link">
              /canary
            </Link>
            .
          </p>
        </>
      }
    />
  )
}
