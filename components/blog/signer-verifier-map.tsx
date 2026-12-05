import type { ReactElement, ReactNode } from "react"

import { formatVersion, verifierFloors } from "@/lib/pqc/checker"
import {
  type IdentityRole,
  type TrustPolicy,
  algorithmNames,
  artifactSignaturePath,
} from "@/lib/pqc/policy"

const COLUMNS = ["key", "made by", "where", "checked by"] as const

const ROW_GRID = "sm:grid sm:grid-cols-[7.5rem_1.3fr_1fr_1.3fr] sm:gap-x-4"

const rpgp = `rpgp ${formatVersion(verifierFloors.rpgp)}+`
const sequoia = `sequoia ${formatVersion(verifierFloors.sequoia)}+ on openssl ${formatVersion(verifierFloors.openssl).replace(/\.0$/u, "")}+`

const short = (fingerprint: string): string => `${fingerprint.slice(0, 8)}…`

type Row = {
  readonly role: IdentityRole
  readonly algorithm: number
  readonly fingerprint: string
  readonly detached: boolean
}

function madeBy(row: Row): string {
  return row.detached
    ? `sqop (${sequoia}), from a password-encrypted key file`
    : "gpg, on the yubikey"
}

function checkedBy(row: Row): ReactNode {
  return row.detached ? (
    <span className="flex flex-col gap-0.5">
      <span>rsopv ({rpgp})</span>
      <span className="text-muted">and</span>
      <span>sqop ({sequoia})</span>
      <span className="text-muted">same key, same time</span>
    </span>
  ) : (
    "openpgp.js"
  )
}

function where(row: Row): ReactNode {
  if (!row.detached) return "inside the file (clearsigned)"
  const path = artifactSignaturePath("/<file>", short(row.fingerprint))
  const name = path.lastIndexOf("/<file>") + 1
  return (
    <code className="font-mono text-[0.72rem]">
      {path.slice(0, name)}
      <wbr />
      <span className="whitespace-nowrap">{path.slice(name)}</span>
    </code>
  )
}

function Field({
  label,
  children,
}: {
  readonly label: string
  readonly children: ReactNode
}): ReactElement {
  return (
    <div className="grid grid-cols-[5.5rem_1fr] gap-x-3 sm:block">
      <dt className="font-display text-[0.72rem] text-muted sm:sr-only">
        {label}
      </dt>
      <dd className="min-w-0 text-[0.78rem] leading-[1.5]">{children}</dd>
    </div>
  )
}

export function SignerVerifierMap({
  policy,
}: {
  readonly policy: TrustPolicy
}): ReactElement {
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
  const rows: readonly Row[] = first.signers.map((role) => {
    const identity = policy.identities.find((entry) => entry.role === role)
    if (identity === undefined) {
      throw new Error(`the policy names no ${role} identity`)
    }
    return {
      role,
      algorithm: identity.algorithm,
      fingerprint: identity.fingerprint,
      detached: role in first.signatures,
    }
  })
  const checks = rows.reduce((sum, row) => sum + (row.detached ? 2 : 1), 0)
  const paths = policy.artifacts.map((artifact) => artifact.path)

  return (
    <figure className="flex flex-col gap-3">
      <p className="font-display text-[0.85rem] leading-[1.6]">
        each of{" "}
        {paths.map((path, index) => (
          <span key={path}>
            <code className="font-mono text-[0.78rem] whitespace-nowrap">
              {path}
            </code>
            {index === paths.length - 2
              ? " and "
              : index < paths.length - 2
                ? ", "
                : ""}
          </span>
        ))}{" "}
        carries {String(rows.length)} signatures:
      </p>
      <div
        aria-hidden="true"
        className={`hidden font-display text-[0.72rem] text-muted ${ROW_GRID}`}
      >
        {COLUMNS.map((column) => (
          <span key={column}>{column}</span>
        ))}
      </div>
      <ol className="flex flex-col">
        {rows.map((row) => (
          <li
            key={row.role}
            className="flex flex-col gap-2 border-t border-line py-3"
          >
            <p className="font-display text-[0.78rem] text-ink-deep">
              {row.role}{" "}
              <span className="text-muted">
                (algorithm {String(row.algorithm)})
              </span>
            </p>
            <dl className={`flex flex-col gap-1.5 ${ROW_GRID}`}>
              <Field label="key">
                <span className="font-display">
                  {(
                    algorithmNames[row.algorithm] ??
                    `algorithm ${String(row.algorithm)}`
                  ).toLowerCase()}
                </span>{" "}
                <code className="font-mono text-[0.72rem] text-muted">
                  {short(row.fingerprint)}
                </code>
              </Field>
              <Field label="made by">
                <span className="font-display">{madeBy(row)}</span>
              </Field>
              <Field label="where">
                <span className="font-display">{where(row)}</span>
              </Field>
              <Field label="checked by">
                <span className="font-display">{checkedBy(row)}</span>
              </Field>
            </dl>
          </li>
        ))}
      </ol>
      <div className="flex flex-col gap-1 border-t border-line pt-3 font-display text-[0.85rem] leading-[1.6] text-ink">
        <p>
          all {String(checks)} checks accept → file{" "}
          <span data-state="accepted" className="text-sprout">
            accepted
          </span>
        </p>
        <p>
          any rejection, disagreement, missing tool, old version or non-openssl
          sequoia → the build fails
        </p>
      </div>
      <figcaption className="font-display text-[0.78rem] leading-[1.6] text-muted">
        {String(rows.length)} signatures per file, {String(checks)} verifier
        runs; a post-quantum signature counts only when rpgp and sequoia both
        accept it. rpgp never signs.
      </figcaption>
    </figure>
  )
}
