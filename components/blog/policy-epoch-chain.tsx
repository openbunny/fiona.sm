import type { ReactElement, ReactNode } from "react"

import { MathFormula } from "@/components/blog/math-formula"
import { formatLongDate } from "@/lib/iso-date"
import type { AnchorPin } from "@/lib/pqc/anchor"
import { requiredPolicySigners, weakenings } from "@/lib/pqc/evaluate"
import {
  type IdentityRole,
  type ParsedPolicy,
  type PolicyIdentity,
  algorithmNames,
  policyPath,
} from "@/lib/pqc/policy"

const PIN_FILE = "lib/pqc/anchor/pin.json"

const listed = (words: readonly string[]): string =>
  words.length < 2
    ? words.join("")
    : `${words.slice(0, -1).join(", ")} and ${words.at(-1) ?? ""}`

const algorithmName = (identity: PolicyIdentity): string =>
  (
    algorithmNames[identity.algorithm] ??
    `algorithm ${String(identity.algorithm)}`
  ).toLowerCase()

function Literal({ children }: { readonly children: ReactNode }): ReactElement {
  return <code className="font-mono text-[0.75rem] break-all">{children}</code>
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
      <dd className="mb-2 min-w-0 sm:mb-0">{children}</dd>
    </>
  )
}

function Fields({ children }: { readonly children: ReactNode }): ReactElement {
  return (
    <dl className="font-display text-[0.85rem] leading-[1.6] sm:grid sm:grid-cols-[9rem_1fr] sm:gap-x-4 sm:gap-y-1">
      {children}
    </dl>
  )
}

function Epoch({
  link,
  pin,
}: {
  readonly link: ParsedPolicy
  readonly pin: AnchorPin | undefined
}): ReactElement {
  const { policy } = link
  const n = String(policy.epoch)
  return (
    <div className="flex flex-col gap-3 border border-line p-4">
      <p className="font-display text-[0.92rem] font-bold text-ink-deep">
        epoch {n}, {policy.phase} phase
      </p>
      <Fields>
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
                {identity.role}, {algorithmName(identity)}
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
      </Fields>
      {pin === undefined ? null : (
        <p className="border-t border-line pt-3 font-display text-[0.85rem] leading-[1.6]">
          <span className="font-sc text-muted">repository build pin:</span>{" "}
          <code className="font-mono text-[0.75rem]">{PIN_FILE}</code> names
          this policy by its sha-256. it is a reference to epoch {n}, not a
          further epoch.
        </p>
      )}
    </div>
  )
}

function Transition({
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
    <div className="flex gap-3 pl-6">
      <div aria-hidden="true" className="w-px shrink-0 bg-line" />
      <div className="flex flex-col gap-1 py-3 font-display text-[0.85rem] leading-[1.6]">
        <p className="text-ink-deep">
          authenticated transition: epoch {b} is accepted only if
        </p>
        <ul className="list-disc pl-5 text-ink">
          <li>
            it names epoch {a} by its sha-256,{" "}
            <MathFormula
              tex={`\\mathrm{pred}(P_{${b}}) = \\bigl(${a}, \\mathrm{SHA256}(P_{${a}})\\bigr)`}
              after=";"
            />
          </li>
          <li>
            it weakens nothing,{" "}
            <MathFormula tex={`P_{${a}} \\preceq P_{${b}}`} after=":" />{" "}
            {from.policy.phase} to {to.policy.phase};
          </li>
          <li>
            the old policy signers and every newly introduced key sign it,{" "}
            <MathFormula
              tex={`S_{${a}} \\cup (K_{${b}} \\setminus K_{${a}})`}
              after=":"
            />{" "}
            {listed(signers)}.
          </li>
        </ul>
      </div>
    </div>
  )
}

function FullValues({
  chain,
  pin,
}: {
  readonly chain: readonly ParsedPolicy[]
  readonly pin: AnchorPin
}): ReactElement {
  return (
    <details>
      <summary className="cursor-pointer py-1 font-display text-[0.85rem] text-ink-deep">
        full values: digests, validity, keys and paths
      </summary>
      <div className="mt-3 flex flex-col gap-4">
        {chain.map(({ policy, sha256 }) => (
          <section
            key={sha256}
            aria-label={`epoch ${String(policy.epoch)}`}
            className="flex flex-col gap-1"
          >
            <p className="font-display text-[0.85rem] font-bold text-ink-deep">
              epoch {String(policy.epoch)}
            </p>
            <Fields>
              <Field term="sha-256">
                <Literal>{sha256}</Literal>
              </Field>
              <Field term="predecessor">
                {policy.predecessor === null ? (
                  "none"
                ) : (
                  <>
                    epoch {String(policy.predecessor.epoch)},{" "}
                    <Literal>{policy.predecessor.sha256}</Literal>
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
              <Field term="keys">
                <ul>
                  {policy.identities.map((identity) => (
                    <li key={identity.fingerprint}>
                      {identity.role}, {algorithmName(identity)}:{" "}
                      <Literal>{identity.fingerprint}</Literal>
                    </li>
                  ))}
                </ul>
              </Field>
            </Fields>
          </section>
        ))}
        <section
          aria-label="repository build pin"
          className="flex flex-col gap-1"
        >
          <p className="font-display text-[0.85rem] font-bold text-ink-deep">
            repository build pin
          </p>
          <Fields>
            <Field term="file">
              <Literal>{PIN_FILE}</Literal>
            </Field>
            <Field term="epoch">{String(pin.epoch)}</Field>
            <Field term="sha-256">
              <Literal>{pin.sha256}</Literal>
            </Field>
          </Fields>
        </section>
      </div>
    </details>
  )
}

export function PolicyEpochChain({
  chain,
  pin,
}: {
  readonly chain: readonly ParsedPolicy[]
  readonly pin: AnchorPin
}): ReactElement {
  if (chain.length === 0) {
    throw new Error("PolicyEpochChain needs at least epoch 0")
  }
  const pinned = chain.find((link) => link.policy.epoch === pin.epoch)
  if (pinned !== undefined && pinned.sha256 !== pin.sha256) {
    throw new Error(
      `the pin names epoch ${String(pin.epoch)} by a digest the drawn policy does not have`
    )
  }
  return (
    <figure className="my-6 flex flex-col gap-4">
      <ol className="flex flex-col">
        {chain.map((link, index) => {
          const previous = chain[index - 1]
          return (
            <li key={link.sha256}>
              {previous === undefined ? null : (
                <Transition from={previous} to={link} />
              )}
              <Epoch link={link} pin={link === pinned ? pin : undefined} />
            </li>
          )
        })}
      </ol>
      <div className="flex flex-col gap-2 font-display text-[0.85rem] leading-[1.6]">
        {pinned === undefined ? (
          <p>
            the repository build pin has since moved to epoch{" "}
            {String(pin.epoch)}; this figure shows the activation.
          </p>
        ) : null}
        <p>
          the pin anchors the build, not a reader. the build gate, and pqc
          verify unless given another anchor, start from the pinned digest, walk
          the chain forward from epoch 0, and fail unless it ends there. a
          reader&apos;s independent anchor is a policy digest obtained outside
          this site, passed to pqc verify with --trust-anchor-sha256; a digest
          copied from this site or its repository comes from the same origin as
          the policy and is not an independent trust anchor.
        </p>
      </div>
      <FullValues chain={chain} pin={pin} />
      <figcaption className="font-display text-[0.78rem] leading-[1.6] text-muted">
        each epoch names its predecessor&apos;s sha-256 and is signed by the old
        policy signers and every new key.
      </figcaption>
    </figure>
  )
}
