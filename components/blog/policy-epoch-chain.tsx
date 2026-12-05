import type { ReactElement, ReactNode } from "react"

import { MathFormula } from "@/components/blog/math-formula"
import { formatLongDate } from "@/lib/iso-date"
import type { AnchorPin } from "@/lib/pqc/anchor"
import { requiredPolicySigners, weakenings } from "@/lib/pqc/evaluate"
import {
  type IdentityRole,
  type ParsedPolicy,
  algorithmNames,
  policyPath,
} from "@/lib/pqc/policy"

const abbreviate = (hex: string): string => `${hex.slice(0, 16)}…`

const listed = (words: readonly string[]): string =>
  words.length < 2
    ? words.join("")
    : `${words.slice(0, -1).join(", ")} and ${words.at(-1) ?? ""}`

function Literal({ children }: { readonly children: ReactNode }): ReactElement {
  return (
    <code className="font-mono text-[0.72rem] whitespace-nowrap">
      {children}
    </code>
  )
}

function Field({
  term,
  children,
}: {
  readonly term: ReactNode
  readonly children: ReactNode
}): ReactElement {
  return (
    <>
      <dt className="text-muted">{term}</dt>
      <dd className="mb-2 sm:mb-0">{children}</dd>
    </>
  )
}

function Box({
  title,
  mark,
  children,
}: {
  readonly title: string
  readonly mark?: string
  readonly children: ReactNode
}): ReactElement {
  return (
    <div className="flex flex-col gap-3 border border-line p-4">
      <p className="flex items-baseline justify-between gap-3 font-display text-[0.92rem] font-bold text-ink-deep">
        <span>{title}</span>
        {mark === undefined ? null : (
          <span
            data-state={mark}
            className="text-[0.78rem] font-normal text-sprout"
          >
            {mark}
          </span>
        )}
      </p>
      <dl className="font-display text-[0.78rem] leading-[1.6] sm:grid sm:grid-cols-[9rem_1fr] sm:gap-x-4 sm:gap-y-1">
        {children}
      </dl>
    </div>
  )
}

function Connector({
  children,
}: {
  readonly children: ReactNode
}): ReactElement {
  return (
    <div className="flex gap-3 pl-6">
      <div aria-hidden="true" className="w-px shrink-0 bg-line" />
      <ul className="flex flex-col gap-1 py-3 font-display text-[0.78rem] leading-[1.6] text-muted">
        {children}
      </ul>
    </div>
  )
}

function Epoch({ link }: { readonly link: ParsedPolicy }): ReactElement {
  const { policy } = link
  const n = String(policy.epoch)
  return (
    <Box title={policy.epoch === 0 ? "epoch 0, the root" : `epoch ${n}`}>
      <Field term="phase">{policy.phase}</Field>
      <Field
        term={
          <>
            keys, <MathFormula tex={`K_{${n}}`} />
          </>
        }
      >
        <ul>
          {policy.identities.map((identity) => (
            <li key={identity.fingerprint}>
              {identity.role},{" "}
              {(
                algorithmNames[identity.algorithm] ??
                `algorithm ${String(identity.algorithm)}`
              ).toLowerCase()}{" "}
              <Literal>{`${identity.fingerprint.slice(0, 8)}…`}</Literal>
            </li>
          ))}
        </ul>
      </Field>
      <Field
        term={
          <>
            policy signers, <MathFormula tex={`S_{${n}}`} />
          </>
        }
      >
        {listed(policy.policySigners)}
      </Field>
      <Field term="predecessor">
        {policy.predecessor === null ? (
          "none"
        ) : (
          <>
            epoch {String(policy.predecessor.epoch)},{" "}
            <Literal>{abbreviate(policy.predecessor.sha256)}</Literal>
          </>
        )}
      </Field>
      <Field term="valid">
        {formatLongDate(policy.issued.slice(0, 10))} to{" "}
        {formatLongDate(policy.expires.slice(0, 10))}
      </Field>
      {policy.epoch === 0 ? null : (
        <Field term="served at">
          <Literal>{policyPath(policy.epoch)}</Literal>
        </Field>
      )}
      <Field term="sha-256">
        <Literal>{abbreviate(link.sha256)}</Literal>
      </Field>
    </Box>
  )
}

function Step({
  from,
  to,
}: {
  readonly from: ParsedPolicy
  readonly to: ParsedPolicy
}): ReactElement {
  const a = String(from.policy.epoch)
  const b = String(to.policy.epoch)
  const weakened = weakenings(from.policy, to.policy)
  if (weakened.length > 0) {
    throw new Error(
      `epoch ${b} weakens epoch ${a} (${weakened.join("; ")}); the figure states that nothing was weakened`
    )
  }
  const signers: readonly IdentityRole[] = [
    ...requiredPolicySigners(from.policy, to.policy).values(),
  ].map((identity) => identity.role)
  return (
    <Connector>
      <li>
        epoch {b} names epoch {a}:{" "}
        <MathFormula
          tex={`\\mathrm{pred}(P_{${b}}) = \\bigl(${a}, \\mathrm{SHA256}(P_{${a}})\\bigr)`}
        />
      </li>
      <li>
        <MathFormula tex={`P_{${a}} \\preceq P_{${b}}`} after=":" />{" "}
        {from.policy.phase} to {to.policy.phase}, nothing weakened
      </li>
      <li>
        signed by{" "}
        <MathFormula
          tex={`S_{${a}} \\cup (K_{${b}} \\setminus K_{${a}})`}
          after=":"
        />{" "}
        {listed(signers)}
      </li>
    </Connector>
  )
}

export function PolicyEpochChain({
  chain,
  pin,
}: {
  readonly chain: readonly ParsedPolicy[]
  readonly pin: AnchorPin
}): ReactElement {
  const last = chain.at(-1)
  if (last === undefined) {
    throw new Error("PolicyEpochChain needs at least epoch 0")
  }
  const pinsLast = pin.epoch === last.policy.epoch
  return (
    <figure className="my-6 flex flex-col gap-3">
      <ol className="flex flex-col">
        {chain.map((link, index) => {
          const previous = chain[index - 1]
          return (
            <li key={link.sha256}>
              {previous === undefined ? null : (
                <Step from={previous} to={link} />
              )}
              <Epoch link={link} />
            </li>
          )
        })}
        <li>
          <Connector>
            <li>
              {pinsLast
                ? `the pin names epoch ${String(pin.epoch)} by its sha-256`
                : `later epochs extend the chain; the pin now names epoch ${String(pin.epoch)}`}
            </li>
          </Connector>
          <Box title="pin" mark="pinned">
            <Field term="file">
              <Literal>lib/pqc/anchor/pin.json</Literal>
            </Field>
            <Field term="epoch">{String(pin.epoch)}</Field>
            <Field term="sha-256">
              <Literal>{abbreviate(pin.sha256)}</Literal>
            </Field>
          </Box>
        </li>
      </ol>
      <figcaption className="font-display text-[0.78rem] leading-[1.6] text-muted">
        each epoch names its predecessor&apos;s sha-256 and is signed by the old
        policy signers and every new key. the build gate and pqc verify both
        start from the pinned digest, walk the chain forward from epoch 0, and
        fail unless it ends there. the full digests are in the last paragraph.
      </figcaption>
    </figure>
  )
}
