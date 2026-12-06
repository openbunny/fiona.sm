import type { ReactElement } from "react"

import { canary } from "@/lib/canary/canary"
import {
  type StatementKeyScope,
  statementKeyScope,
} from "@/lib/canary/statement-scope"
import { formatLongDateTime } from "@/lib/iso-date"
import { verifyClearsigned } from "@/lib/openpgp-armor"
import type { ParsedPolicy } from "@/lib/pqc/policy"

const prose = "font-display text-[0.92rem] leading-[1.7] text-pretty"

function ScopeText({
  scope,
  parsed,
  signedAt,
}: {
  readonly scope: StatementKeyScope
  readonly parsed: ParsedPolicy
  readonly signedAt: string
}): ReactElement {
  const { policy, sha256 } = parsed
  const count = String(policy.identities.length)
  if (scope.kind === "unrecognised") {
    return (
      <p className={prose} data-scope="unrecognised">
        this page cannot tell which keys clauses 1 and 2 of the statement refer
        to: {scope.reason}. read those clauses in the statement itself.
      </p>
    )
  }
  if (scope.kind === "unnamed") {
    return (
      <p className={prose} data-scope="unnamed">
        clause 1 speaks of &ldquo;the private key matching the fingerprint
        published on this page&rdquo;: one key, named by no fingerprint. this
        page lists {count} signing keys, and the clause does not say which one
        it means, so it is not a custody statement about all {count}.
        {Date.parse(signedAt) < Date.parse(policy.issued) ? (
          <>
            {" "}
            the statement was signed at {formatLongDateTime(signedAt)}; epoch{" "}
            {String(policy.epoch)}, the policy that names all {count} keys, was
            issued later, at {formatLongDateTime(policy.issued)}.
          </>
        ) : null}
      </p>
    )
  }
  const listed = new Map(
    policy.identities.map((identity) => [identity.role, identity.fingerprint])
  )
  const matches =
    scope.policyEpoch === policy.epoch &&
    scope.policySha256 === sha256 &&
    scope.keys.length === listed.size &&
    scope.keys.every((key) => listed.get(key.role) === key.fingerprint)
  return (
    <p className={prose} data-scope="named">
      clauses 1 and 2 cover{" "}
      {scope.custody === "classical"
        ? "the classical key the statement lists"
        : `every key the statement lists (${String(scope.keys.length)})`}
      . the list names trust policy epoch {String(scope.policyEpoch)}, sha-256{" "}
      <span className="font-mono text-[0.85em]">{scope.policySha256}</span>,
      which{" "}
      {matches
        ? "is the policy this page shows"
        : `differs from the policy this page shows, epoch ${String(policy.epoch)}`}
      .
    </p>
  )
}

export function CustodyScopeNote({
  scope,
  parsed,
  signedAt,
}: {
  readonly scope: StatementKeyScope
  readonly parsed: ParsedPolicy
  readonly signedAt: string
}): ReactElement {
  return (
    <div className="mt-6 flex flex-col gap-3">
      <ScopeText scope={scope} parsed={parsed} signedAt={signedAt} />
      <p className={prose}>
        a valid signature shows that its key signed those bytes. it says nothing
        about who holds the key: only the statement&apos;s clauses make that
        claim, and only for the keys they name.
      </p>
    </div>
  )
}

export async function CustodyScope({
  parsed,
}: {
  readonly parsed: ParsedPolicy
}): Promise<ReactElement> {
  const cleartext = await verifyClearsigned(
    canary.signedStatement,
    canary.publicKey
  )
  return (
    <CustodyScopeNote
      scope={statementKeyScope(cleartext)}
      parsed={parsed}
      signedAt={canary.signedAt}
    />
  )
}
