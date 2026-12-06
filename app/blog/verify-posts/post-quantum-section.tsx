import { PageSection, SectionHeading } from "@openbunny/react"
import type { ReactElement } from "react"

import Link from "next/link"

import { CommandBlock } from "@/components/command-block"
import {
  postQuantumSigners,
  postQuantumVerifySteps,
} from "@/lib/pqc/artifact-signatures"
import { policyPath, type TrustPolicy } from "@/lib/pqc/policy"

const prose = "font-display text-[0.92rem] leading-[1.7] text-pretty"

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
      <PageSection id={id}>
        <SectionHeading number={number}>post-quantum signatures</SectionHeading>
        <p className={prose}>
          the pinned trust policy is in its {policy.phase} phase: /posts.asc
          carries only its classical ed25519 signature, and no post-quantum key
          signs it.
        </p>
      </PageSection>
    )
  }
  const policyHref = policyPath(policy.epoch)
  return (
    <CommandBlock
      id={id}
      number={number}
      title="verify the post-quantum signatures"
      steps={postQuantumVerifySteps(
        props.origin,
        props.classicalFingerprint,
        "/posts.asc",
        signers
      )}
      copyAll
      lead={
        <>
          <p className={prose}>
            two post-quantum keys also sign /posts.asc, each with a detached
            signature over its exact bytes, clearsign wrapper included:{" "}
            {signers.map((signer) => signer.algorithm).join(" and ")}, as the{" "}
            <Link href={policyHref} className="link">
              trust policy
            </Link>{" "}
            for epoch {policy.epoch} ({policy.phase} phase) requires. for a
            verifier that requires both, as the policy does, they stay
            unforgeable if a quantum computer breaks ed25519, as long as ml-dsa
            or slh-dsa holds; checking the ed25519 signature alone gains nothing
            from them. they add to step {manifestStep}&apos;s classical check
            and do not replace it. run these commands in the directory where
            step {manifestStep} saved posts.asc.
          </p>
          <p className={prose}>
            the keys, signatures, and policy are served by this site, the same
            origin as the manifest, so whoever controls the site can replace
            them together. the sha-256 check below proves only that a
            certificate matches this site&apos;s policy. to check the policy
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
