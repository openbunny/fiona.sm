import type { ReactElement, ReactNode } from "react"

import { formatVersion, verifierFloors } from "@/lib/pqc/checker"
import {
  type IdentityRole,
  type TrustPolicy,
  algorithmNames,
  artifactSignaturePath,
} from "@/lib/pqc/policy"

type Verifier = {
  readonly name: string
  readonly detail: string
}

const rpgpFloor = formatVersion(verifierFloors.rpgp)
const sequoiaFloor = formatVersion(verifierFloors.sequoia)
const opensslFloor = formatVersion(verifierFloors.openssl).replace(/\.0$/u, "")

const clearsignVerifiers: readonly Verifier[] = [
  {
    name: "openpgp.js",
    detail: "openpgp.js, in the build gate and in pqc verify",
  },
]

const detachedVerifiers: readonly Verifier[] = [
  { name: "rpgp", detail: `rsopv, rpgp ${rpgpFloor} or later` },
  {
    name: "sequoia",
    detail: `sqop, sequoia ${sequoiaFloor} or later on openssl ${opensslFloor} or later`,
  },
]

const failures: readonly string[] = [
  "a verifier rejects a signature",
  "rpgp and sequoia disagree: one accepts and the other rejects, or they report a different key or signing time",
  "a signature verifies under a key the policy does not name",
  "a verifier is missing",
  `rpgp is older than ${rpgpFloor} or sequoia older than ${sequoiaFloor}`,
  `sequoia runs on a backend other than openssl ${opensslFloor} or later`,
]

type Row = {
  readonly role: IdentityRole
  readonly algorithm: number
  readonly name: string
  readonly components: readonly string[]
  readonly fingerprint: string
  readonly detached: boolean
  readonly verifiers: readonly Verifier[]
}

const ruleText = "font-display text-[0.85rem] leading-[1.6]"

function Field({
  label,
  children,
}: {
  readonly label: string
  readonly children: ReactNode
}): ReactElement {
  return (
    <>
      <dt className="font-display text-[0.75rem] text-muted">{label}</dt>
      <dd className="mb-2 min-w-0 font-display text-[0.85rem] leading-[1.6] sm:mb-0">
        {children}
      </dd>
    </>
  )
}

function Literal({ children }: { readonly children: ReactNode }): ReactElement {
  return <code className="font-mono text-[0.75rem] break-all">{children}</code>
}

function SignatureRow({
  row,
  index,
}: {
  readonly row: Row
  readonly index: number
}): ReactElement {
  return (
    <li className="flex flex-col gap-3 border-t border-line py-4">
      <p className="font-display text-[0.92rem] font-bold text-ink-deep">
        {String(index + 1)}.{" "}
        {row.detached ? `${row.role} sidecar` : "original identity"}
      </p>
      <dl className="flex flex-col sm:grid sm:grid-cols-[8rem_1fr] sm:gap-x-4 sm:gap-y-2">
        <Field label="algorithm">
          {row.name}, openpgp algorithm {String(row.algorithm)}
        </Field>
        <Field label="form">
          {row.detached
            ? "a detached signature in its own ascii-armored .sig file"
            : "a clearsignature embedded in the file"}
        </Field>
        <Field label="covers">
          {row.detached
            ? "the exact published bytes of the file, clearsignature included"
            : "the file's cleartext, canonicalised as openpgp text"}
        </Field>
        {row.components.length < 2 ? null : (
          <Field label="components">
            <p>
              one signature carrying {String(row.components.length)} component
              signatures; each must verify:
            </p>
            <ul className="list-disc pl-5">
              {row.components.map((component) => (
                <li key={component}>{component}</li>
              ))}
            </ul>
          </Field>
        )}
        <Field label="verified by">
          <ul className="list-disc pl-5">
            {row.verifiers.map((verifier) => (
              <li key={verifier.name}>{verifier.name}</li>
            ))}
          </ul>
          {row.verifiers.length < 2 ? null : (
            <p>each must accept it, reporting the same key and signing time</p>
          )}
        </Field>
      </dl>
      <details>
        <summary className="cursor-pointer py-1 font-display text-[0.85rem] text-ink-deep">
          key, custody and location
        </summary>
        <dl className="mt-2 flex flex-col sm:grid sm:grid-cols-[8rem_1fr] sm:gap-x-4 sm:gap-y-2">
          <Field label="fingerprint">
            <Literal>{row.fingerprint}</Literal>
          </Field>
          <Field label="custody">
            {row.detached
              ? "a password-encrypted software key file; sqop signs with it, and rpgp only verifies"
              : "the secret key stays on the yubikey; gpg signs with it"}
          </Field>
          <Field label="tools">
            <ul>
              {row.verifiers.map((verifier) => (
                <li key={verifier.name}>{verifier.detail}</li>
              ))}
            </ul>
          </Field>
          <Field label="location">
            {row.detached ? (
              <Literal>
                {artifactSignaturePath("/<file>", row.fingerprint)}
              </Literal>
            ) : (
              "inside each protected file"
            )}
          </Field>
        </dl>
      </details>
    </li>
  )
}

function signatureRows(policy: TrustPolicy): readonly Row[] {
  const [first, ...rest] = policy.artifacts
  if (
    first === undefined ||
    rest.some(
      (artifact) =>
        artifact.signers.join() !== first.signers.join() ||
        Object.keys(artifact.signatures).join() !==
          Object.keys(first.signatures).join()
    )
  ) {
    throw new Error(
      "SignerVerifierMap draws one row set for every file; this policy's files differ in signers"
    )
  }
  return first.signers.map((role) => {
    const identity = policy.identities.find((entry) => entry.role === role)
    if (identity === undefined) {
      throw new Error(`the policy names no ${role} identity`)
    }
    const detached = role in first.signatures
    for (const artifact of policy.artifacts) {
      const path = artifact.signatures[role]
      if (
        detached &&
        path !== artifactSignaturePath(artifact.path, identity.fingerprint)
      ) {
        throw new Error(
          `the ${role} signature on ${artifact.path} is not at the path the figure states`
        )
      }
    }
    const name = (
      algorithmNames[identity.algorithm] ??
      `algorithm ${String(identity.algorithm)}`
    ).toLowerCase()
    return {
      role,
      algorithm: identity.algorithm,
      name,
      components: name.split("+"),
      fingerprint: identity.fingerprint,
      detached,
      verifiers: detached ? detachedVerifiers : clearsignVerifiers,
    }
  })
}

export function SignerVerifierMap({
  policy,
}: {
  readonly policy: TrustPolicy
}): ReactElement {
  const rows = signatureRows(policy)
  const runs = rows.reduce((sum, row) => sum + row.verifiers.length, 0)

  return (
    <figure className="flex flex-col gap-4">
      <div className={`flex flex-col gap-2 ${ruleText}`}>
        <p>
          what epoch {String(policy.epoch)} requires of each protected file:
        </p>
        <ul className="flex flex-col">
          {policy.artifacts.map((artifact) => (
            <li key={artifact.path}>
              <code className="font-mono text-[0.78rem]">{artifact.path}</code>
            </li>
          ))}
        </ul>
      </div>
      <p className="font-display text-[1.05rem] leading-snug font-bold text-ink-deep">
        per file: {String(rows.length)} signatures · {String(runs)} verifier
        runs
      </p>
      <ol className="flex flex-col">
        {rows.map((row, index) => (
          <SignatureRow key={row.role} row={row} index={index} />
        ))}
      </ol>
      <div
        className={`flex flex-col gap-2 border-t border-line pt-4 ${ruleText}`}
      >
        <p className="font-bold text-ink-deep">
          a file is accepted only if all {String(runs)} verifier runs accept and
          each pair agrees.
        </p>
        <p>it is rejected, and the build fails, if any of these happens:</p>
        <ul className="list-disc pl-5">
          {failures.map((failure) => (
            <li key={failure}>{failure}</li>
          ))}
        </ul>
      </div>
      <figcaption className="font-display text-[0.78rem] leading-[1.6] text-muted">
        the rule the checker applies to each file, not a result: this page runs
        no verifier.
      </figcaption>
    </figure>
  )
}
