import { PageSection, SectionHeading } from "@openbunny/react"
import type { ReactElement } from "react"

import { PostQuantumLimitations } from "@/components/canary/post-quantum-limitations"
import {
  postQuantumNote,
  postQuantumStepGroups,
  postQuantumTools,
} from "@/components/canary/post-quantum-verify"
import { StepGroup, StepList } from "@/components/canary/step-list"
import type { TrustPolicy } from "@/lib/pqc/policy"

const prose = "font-display text-[0.92rem] leading-[1.7] text-pretty"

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
    <PageSection id="post-quantum">
      <SectionHeading number={number}>{title}</SectionHeading>
      <p className={prose}>
        the full verifier checks the policy chain, the signing identities and
        the validity dates on your machine. its history begins with the first
        successful observation you retain.
      </p>
      <StepGroup id="post-quantum-first" title="before you start">
        <div className="flex flex-col gap-2 border border-line p-4">
          <p className={`${prose} text-ink-deep`}>
            <strong>
              get the policy sha-256 from outside this site before you run
              anything.
            </strong>
          </p>
          <p className={prose}>
            fiona publishes it in the signature of every email from
            mail@fiona.sm; any other channel that is not this site will do.
            every check below rests on comparing policy.json with it. the digest
            this page shows comes from the same origin as the policy, the
            certificates and the signatures, so a match against that copy shows
            only that this site agrees with itself.
          </p>
        </div>
        <p className={prose}>tools: {postQuantumTools}</p>
      </StepGroup>
      <StepGroup id="post-quantum-state" title="full verification">
        <StepList prefix={number} start={1} steps={[groups.state]} />
      </StepGroup>
      <StepGroup title="manual signature checks: policy and certificates">
        <StepList prefix={number} start={2} steps={groups.policy} />
      </StepGroup>
      <StepGroup title="fetch the signed files">
        <StepList prefix={number} start={filesStart} steps={groups.files} />
      </StepGroup>
      <StepGroup
        id="post-quantum-required"
        title="verify the individual signatures"
      >
        <p className={prose}>
          every command here must succeed for every file: sqop and rsopv for
          each post-quantum signature, and gpg for the classical one.
        </p>
        <StepList prefix={number} start={checksStart} steps={groups.checks} />
      </StepGroup>
      <StepGroup title="what a pass shows">
        <p className={`${prose} text-muted`}>{postQuantumNote}</p>
        <PostQuantumLimitations policy={policy} />
      </StepGroup>
    </PageSection>
  )
}
