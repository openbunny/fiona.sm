import type { ReactElement } from "react"

import { BandSection } from "@/components/band-section"
import { PostQuantumLimitations } from "@/components/canary/post-quantum-limitations"
import {
  postQuantumNote,
  postQuantumStepGroups,
  postQuantumTools,
} from "@/components/canary/post-quantum-verify"
import { StepGroup, StepList } from "@/components/canary/step-list"
import { proseClass } from "@/components/prose"
import type { TrustPolicy } from "@/lib/pqc/policy"
import {
  sameOriginLimit,
  trustAnchorDistribution,
  trustAnchorRequirement,
} from "@/lib/pqc/summary"

export function PostQuantumSection({
  number,
  title,
  policy,
}: {
  readonly number: string
  readonly title: string
  readonly policy: TrustPolicy
}): ReactElement {
  const groups = postQuantumStepGroups(policy)
  const filesStart = 2 + groups.policy.length
  const checksStart = filesStart + groups.files.length

  return (
    <BandSection id="post-quantum" number={number} heading={title} wide>
      <p className={proseClass}>
        The full verifier checks the policy chain, the signing identities and
        the validity dates on your machine. Its history begins with the first
        successful observation you retain.
      </p>
      <StepGroup id="post-quantum-first" title="Before you start">
        <div className="flex flex-col gap-2 border border-line p-4">
          <p className={`${proseClass} text-ink-deep`}>
            <strong>
              Authenticate the policy SHA-256 independently of this site before
              you run anything.
            </strong>
          </p>
          <p className={proseClass}>{trustAnchorRequirement}</p>
          <p className={proseClass}>{trustAnchorDistribution}</p>
          <p className={proseClass}>
            Every check below rests on comparing <code>policy.json</code> with
            that digest. {sameOriginLimit}
          </p>
        </div>
        <p className={proseClass}>Tools: {postQuantumTools}</p>
      </StepGroup>
      <StepGroup id="post-quantum-state" title="Full verification">
        <StepList prefix={number} start={1} steps={[groups.state]} />
      </StepGroup>
      <StepGroup title="Manual signature checks: policy and certificates">
        <StepList prefix={number} start={2} steps={groups.policy} />
      </StepGroup>
      <StepGroup title="Fetch the signed files">
        <StepList prefix={number} start={filesStart} steps={groups.files} />
      </StepGroup>
      <StepGroup
        id="post-quantum-required"
        title="Verify the individual signatures"
      >
        <p className={proseClass}>
          Every command here must succeed for every file: <code>sqop</code> and{" "}
          <code>rsopv</code> for each post-quantum signature, and{" "}
          <code>gpg</code> for the classical one.
        </p>
        <StepList prefix={number} start={checksStart} steps={groups.checks} />
      </StepGroup>
      <StepGroup title="What a pass shows">
        <p className={`${proseClass} text-muted`}>{postQuantumNote}</p>
        <PostQuantumLimitations policy={policy} />
      </StepGroup>
    </BandSection>
  )
}
