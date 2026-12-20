import type { ReactElement, ReactNode } from "react"

import Link from "next/link"

import { proseClass } from "@/components/prose"
import { signedTextName } from "@/lib/canary/verify-commands"
import type { ParsedPolicy } from "@/lib/pqc/policy"
import { securitySummary } from "@/lib/pqc/summary"

const ecdsa = 19

function Row({
  term,
  children,
}: {
  readonly term: string
  readonly children: ReactNode
}): ReactElement {
  return (
    <div className="grid grid-cols-1 gap-x-6 gap-y-1 border-b border-line py-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
      <dt className="font-sc text-[0.8125rem] leading-[1.6] text-ink-deep">
        {term}
      </dt>
      <dd className={`${proseClass} min-w-0`}>{children}</dd>
    </div>
  )
}

function Files({
  paths,
}: {
  readonly paths: ReadonlyArray<string>
}): ReactNode {
  return paths.map((path, index) => (
    <span key={path}>
      {index === 0 ? null : index === paths.length - 1 ? " and " : ", "}
      <code>{path}</code>
    </span>
  ))
}

export function TrustSummary({
  parsed,
  email,
}: {
  readonly parsed: ParsedPolicy
  readonly email: string
}): ReactElement {
  const summary = securitySummary(parsed)
  const paths = summary.artifacts.map((artifact) => artifact.path)
  const classical = summary.roles.find((role) => role.role === "classical")

  return (
    <>
      <figure className="mt-10 flex flex-col gap-4">
        <figcaption className={proseClass}>
          Five separate questions, each answered by a different check.
        </figcaption>
        <dl className="flex flex-col border-t border-line">
          <Row term="Published requirements">
            The policy for epoch {String(summary.epoch)} names the keys and the
            files each must sign. This site publishes it and this page restates
            it; whether it is fiona&apos;s policy rests on the digest check in
            the post-quantum section.
          </Row>
          <Row term="Cryptographic verification">
            This page runs no verifier. A file is accepted only when every
            required signature verifies on your machine, with the commands
            below. The deploy build applied the same rule with its own
            verifiers, OpenPGP.js for the classical signature and rsopv and sqop
            for the post-quantum ones, before publishing these files; that
            result covers the builder&apos;s copy at build time and does not
            authenticate the copy you receive.
          </Row>
          <Row term="Date currentness">
            The signed renew-by date is the one in{" "}
            <code>{signedTextName("canary.asc")}</code>, which the verify
            commands below save only when the statement verifies. The facts
            above restate it from this page, which no signature covers. Only
            your clock knows whether that date has passed. The status above
            compares the page&apos;s copy with your clock in JavaScript; without
            JavaScript the comparison does not run.
          </Row>
          <Row term="Observation history">
            A first check cannot detect a rollback to an older policy or a
            replayed older statement. That needs an earlier observation you
            kept: <code>pqc verify --state</code> records one, and{" "}
            <code>--require-existing-state</code> refuses to run without it.
          </Row>
          <Row term="Signed scope">
            The signatures cover the exact bytes of <Files paths={paths} />, and
            the policy file <code>{summary.policyHref}</code> carries its own
            detached signatures, which the chain check verifies. Nothing else is
            signed: not this page and not the rest of the site. A valid
            signature shows which key signed those bytes, not that the
            statement&apos;s clauses are true.
          </Row>
        </dl>
      </figure>
      <figure className="mt-10 flex flex-col gap-4">
        <figcaption className={proseClass}>
          Four separate systems. A control in one does not cover another.
        </figcaption>
        <dl className="flex flex-col border-t border-line">
          <Row term="Website signing">
            The {String(summary.roles.length)} keys of epoch{" "}
            {String(summary.epoch)} sign <Files paths={paths} />; the policy
            file carries detached signatures of its own.
          </Row>
          <Row term="Email encryption">
            Mail to {email} is encrypted to the certificate that security.txt
            names in its encryption fields and the web key directory serves. The
            post-quantum keys above only sign.
          </Row>
          <Row term="TLS">
            HTTPS authenticates the connection to the server answering for this
            origin, with that server&apos;s certificate. It does not
            authenticate the signed files, and they do not authenticate the
            connection.
          </Row>
          <Row term="SSH">
            Keys for repository and host access over SSH are separate. This
            policy names none of them, and nothing on this page attests to them.
          </Row>
        </dl>
      </figure>
      {classical === undefined || classical.algorithm === ecdsa ? null : (
        <p className={`${proseClass} mt-6`} data-deployment="not-deployed">
          <strong>Assessed, not deployed:</strong> a classical signer on P-521
          with SHA-512, and post-quantum mail encryption, have been tried with
          disposable fixture keys only. The policy above still names{" "}
          {classical.algorithmName} for the classical role, and the mail
          certificate is unchanged. Neither takes effect until a new policy
          epoch is published and pinned.{" "}
          <Link
            href="/blog/what-a-key-transition-preserves"
            className="link inline-flex min-h-6 items-center"
          >
            What a key transition preserves
          </Link>
        </p>
      )}
    </>
  )
}
