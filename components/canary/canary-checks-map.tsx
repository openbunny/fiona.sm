import { Fragment, type ReactElement, type ReactNode } from "react"

import { blockHashPrefix } from "@/lib/canary/block-hash"
import { formatBlockHeight } from "@/lib/canary/proof-of-date"
import { formatLongDateTime } from "@/lib/iso-date"
import type { TrustPolicy } from "@/lib/pqc/policy"
import { algorithmNames } from "@/lib/pqc/policy"

type Lane = {
  readonly key: string
  readonly title: string
  readonly subjects: ReadonlyArray<string>
  readonly tool: ReactNode
  readonly literals: ReadonlyArray<readonly [string, string]>
  readonly proves: string
  readonly href: string
  readonly section: string
  readonly sectionTitle: string
}

type Section = { readonly number: string; readonly title: string }

export type CheckSections = {
  readonly verify: Section
  readonly postQuantum: Section
  readonly proofOfDate: Section
}

const digestPrefix = (hex: string): string => `${hex.slice(0, 8)}…`

const fingerprintPrefix = (fingerprint: string): string =>
  `${fingerprint.slice(0, 4)} ${fingerprint.slice(4, 8)}…`

function postQuantumSubjects(policy: TrustPolicy): ReadonlyArray<string> {
  return policy.identities
    .filter((identity) => identity.role !== "classical")
    .map(
      (identity) =>
        `${(algorithmNames[identity.algorithm] ?? `algorithm ${String(identity.algorithm)}`).toLowerCase()} (${identity.role})`
    )
}

function lanes(
  props: Parameters<typeof CanaryChecksMap>[0]
): ReadonlyArray<Lane> {
  const { sections, policy } = props
  return [
    {
      key: "classical",
      title: "who signed it",
      subjects: [`classical signature, ${props.algorithm.toLowerCase()}`],
      tool: <code>gpg</code>,
      literals: [["key", fingerprintPrefix(props.fingerprint)]],
      proves:
        "signed by the key on this page; compare the fingerprint off-site",
      href: "#verify",
      section: sections.verify.number,
      sectionTitle: sections.verify.title,
    },
    {
      key: "post-quantum",
      title: "who signed it, post-quantum",
      subjects: postQuantumSubjects(policy),
      tool: (
        <>
          <code>sqop</code> <span className="font-display">and</span>{" "}
          <code>rsopv</code>
        </>
      ),
      literals: [["policy", digestPrefix(props.policySha256)]],
      proves: `each signature accepted by both verifiers under policy epoch ${String(policy.epoch)}; compare the policy sha-256 off-site`,
      href: "#post-quantum",
      section: sections.postQuantum.number,
      sectionTitle: sections.postQuantum.title,
    },
    {
      key: "proof-of-date",
      title: "not signed before",
      subjects: ["monero block"],
      tool: <span className="font-display">any public monero node</span>,
      literals: [
        ["block", formatBlockHeight(props.moneroBlockHeight)],
        ["hash", blockHashPrefix(props.moneroBlockHash)],
      ],
      proves: "the statement was written after this block existed",
      href: "#proof-of-date",
      section: sections.proofOfDate.number,
      sectionTitle: sections.proofOfDate.title,
    },
  ]
}

function Words({ text }: { readonly text: string }): ReactElement {
  return (
    <>
      {text.split(" ").map((word, index) => (
        <Fragment key={`${String(index)}-${word}`}>
          {index === 0 ? null : " "}
          <span className="whitespace-nowrap">{word}</span>
        </Fragment>
      ))}
    </>
  )
}

function LaneItem({
  lane,
  last,
}: {
  readonly lane: Lane
  readonly last: boolean
}): ReactElement {
  return (
    <li className="relative flex flex-col gap-1 pt-6 pl-4 sm:pt-0 sm:pl-0">
      <span
        aria-hidden="true"
        className={`absolute top-0 left-0 border-l border-line sm:hidden ${last ? "h-[2.15rem]" : "h-full"}`}
      />
      <span
        aria-hidden="true"
        className="absolute top-[2.15rem] left-0 w-3 border-t border-line sm:hidden"
      />
      <span
        aria-hidden="true"
        className="-mb-1 hidden h-4 w-0 border-l border-line sm:block"
      />
      <p className="font-display text-[0.92rem] leading-snug text-ink-deep">
        <Words text={lane.title} />
      </p>
      {lane.subjects.map((subject) => (
        <p
          key={subject}
          className="font-display text-[0.8rem] leading-snug text-ink"
        >
          <Words text={subject} />
        </p>
      ))}
      <p className="font-mono text-[0.72rem] leading-snug">{lane.tool}</p>
      {lane.literals.map(([label, value]) => (
        <p key={label} className="font-mono text-[0.72rem] leading-snug">
          <span className="text-muted">{label}</span> {value}
        </p>
      ))}
      <p className="font-display text-[0.8rem] leading-snug text-muted">
        passing proves: {lane.proves}
      </p>
      <p className="font-mono text-[0.72rem] leading-snug">
        <a href={lane.href} className="link">
          §{lane.section} {lane.sectionTitle}
        </a>
      </p>
    </li>
  )
}

export function CanaryChecksMap(props: {
  readonly statementHref: string
  readonly signedAt: string
  readonly algorithm: string
  readonly fingerprint: string
  readonly previousStatementHash: string
  readonly moneroBlockHeight: number
  readonly moneroBlockHash: string
  readonly policy: TrustPolicy
  readonly policySha256: string
  readonly sections: CheckSections
  readonly historyHref: string | undefined
}): ReactElement {
  if (props.policy.phase === "legacy") {
    throw new Error("a legacy policy has no post-quantum check to map")
  }
  const statement = props.statementHref.split("/").at(-1) ?? props.statementHref
  const previous = digestPrefix(props.previousStatementHash)
  const { sections } = props
  const checks = lanes(props)

  return (
    <figure className="mt-10 flex flex-col">
      <div className="flex flex-col gap-1 border border-line px-4 py-3 sm:mx-auto sm:w-fit sm:items-center">
        <p className="font-mono text-[0.8rem]">{statement}</p>
        <p className="font-display text-[0.8rem] text-muted">
          signed{" "}
          <time dateTime={props.signedAt} className="whitespace-nowrap">
            {formatLongDateTime(props.signedAt)}
          </time>
        </p>
      </div>
      <span
        aria-hidden="true"
        className="mx-auto hidden h-4 w-0 border-l border-line sm:block"
      />
      <span
        aria-hidden="true"
        className="mr-[calc((100%-3rem)/3)] hidden border-t border-line sm:block"
      />
      <ol className="ml-3 flex flex-col sm:ml-0 sm:grid sm:grid-cols-3 sm:gap-6">
        {checks.map((lane, index) => (
          <LaneItem
            key={lane.key}
            lane={lane}
            last={index === checks.length - 1}
          />
        ))}
      </ol>
      <dl className="mt-6 grid grid-cols-1 gap-y-1 border-t border-line pt-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-x-8 sm:gap-y-3">
        <dt className="font-mono text-[0.72rem] text-muted">chains to</dt>
        <dd className="font-mono text-[0.8rem]">
          {props.historyHref === undefined ? (
            "the previous statement"
          ) : (
            <a href={props.historyHref} className="link">
              the previous statement
            </a>
          )}
          , sha-256 {previous}
        </dd>
      </dl>
      <figcaption className="mt-4 font-display text-[0.92rem] leading-[1.7] text-pretty text-muted">
        one statement, three independent checks: the classical signature
        (section {sections.verify.number}), the two post-quantum signatures,
        each checked by two verifiers (section {sections.postQuantum.number}),
        and the monero block that sets the earliest possible signing time
        (section {sections.proofOfDate.number}). the renewal date marks when it
        stops speaking for today.
      </figcaption>
    </figure>
  )
}
