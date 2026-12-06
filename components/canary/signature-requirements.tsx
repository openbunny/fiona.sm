import type { ReactElement, ReactNode } from "react"

import type { IdentityRole, ParsedPolicy } from "@/lib/pqc/policy"
import { type SignatureForm, securitySummary } from "@/lib/pqc/summary"

type Requirement = {
  readonly role: IdentityRole
  readonly algorithm: string
  readonly algorithmId: number
  readonly fingerprint: string
  readonly certificate: string
  readonly signature: SignatureForm
  readonly signaturePath: string | undefined
  readonly form: string
  readonly verifiers: ReadonlyArray<string>
}

const prose = "font-display text-[0.92rem] leading-[1.6] text-pretty"
const code = "font-mono text-[0.85em]"
const linkClass = "link inline-flex min-h-6 items-center"

function form(signature: SignatureForm, algorithm: string): string {
  if (signature === "clearsignature")
    return "the clearsignature inside the file"
  const parts = algorithm.split("+")
  if (parts.length === 1) return "one detached signature"
  return `one detached signature with ${String(parts.length)} parts, ${parts.join(" and ")}; every part must verify`
}

export function signatureRequirements(
  parsed: ParsedPolicy,
  artifactPath: string
): ReadonlyArray<Requirement> {
  const summary = securitySummary(parsed)
  const artifact = summary.artifacts.find(
    (candidate) => candidate.path === artifactPath
  )
  if (artifact === undefined) {
    throw new Error(`the policy names no artifact at ${artifactPath}`)
  }
  return artifact.signatures.map((signature) => {
    const identity = summary.roles.find(
      (candidate) => candidate.role === signature.role
    )
    if (identity === undefined) {
      throw new Error(`the policy names no ${signature.role} identity`)
    }
    return {
      role: signature.role,
      algorithm: identity.algorithmName,
      algorithmId: identity.algorithm,
      fingerprint: identity.fingerprint,
      certificate: identity.certificate,
      signature: signature.form,
      signaturePath: signature.path,
      form: form(signature.form, identity.algorithmName),
      verifiers:
        signature.form === "clearsignature" ? ["gpg"] : ["sqop", "rsopv"],
    }
  })
}

function Covers({
  requirement,
  file,
}: {
  readonly requirement: Requirement
  readonly file: string
}): ReactElement {
  if (requirement.signature === "clearsignature") {
    return (
      <p className={prose}>
        it covers the statement text between the armor headers and{" "}
        <code className={code}>-----BEGIN PGP SIGNATURE-----</code>, after the
        canonicalisation of{" "}
        <a
          href="https://www.rfc-editor.org/rfc/rfc9580.html#section-7"
          className="link"
        >
          rfc 9580 §7
        </a>
        : dash-escapes removed, trailing whitespace dropped, line endings
        normalised. the armor headers are not signed.
      </p>
    )
  }
  return (
    <p className={prose}>
      it covers every byte of <code className={code}>{file}</code> as published,
      from <code className={code}>-----BEGIN PGP SIGNED MESSAGE-----</code> to{" "}
      <code className={code}>-----END PGP SIGNATURE-----</code>, the classical
      signature included.{" "}
      {requirement.signaturePath === undefined ? null : (
        <a href={requirement.signaturePath} className={linkClass}>
          <span className="sr-only">{requirement.role}&nbsp;</span>signature
          file
        </a>
      )}
    </p>
  )
}

function Verifiers({
  names,
}: {
  readonly names: ReadonlyArray<string>
}): ReactNode {
  return names.map((verifier, index) => (
    <span key={verifier}>
      {index === 0 ? null : " and "}
      <code className={code}>{verifier}</code>
    </span>
  ))
}

export function SignatureRequirements({
  policy,
  statementHref,
}: {
  readonly policy: ParsedPolicy
  readonly statementHref: string
}): ReactElement {
  const requirements = signatureRequirements(policy, statementHref)
  const runs = requirements.reduce(
    (total, requirement) => total + requirement.verifiers.length,
    0
  )
  const file = statementHref.split("/").at(-1) ?? statementHref

  return (
    <figure className="mt-10 flex flex-col gap-4">
      <figcaption className="font-display text-[0.92rem] leading-[1.7] text-pretty">
        under the {policy.policy.phase} policy, epoch{" "}
        {String(policy.policy.epoch)}, <code className={code}>{file}</code>{" "}
        needs <strong>{String(requirements.length)} signatures</strong>, checked
        in <strong>{String(runs)} verifier runs</strong>. every run must
        succeed: this is not a threshold, and one failure rejects the file. a
        post-quantum signature counts only when both sqop and rsopv accept it.
      </figcaption>
      <dl className="flex flex-col border-t border-line">
        {requirements.map((requirement) => (
          <div
            key={requirement.role}
            className="grid grid-cols-1 gap-x-6 gap-y-1 border-b border-line py-3 sm:grid-cols-[8rem_minmax(0,1fr)]"
          >
            <dt className="font-sc text-[0.92rem] text-ink-deep">
              {requirement.role}
            </dt>
            <dd className="flex min-w-0 flex-col gap-1">
              <p className="font-mono text-[0.8rem]">
                {requirement.algorithm}, openpgp algorithm{" "}
                {String(requirement.algorithmId)}
              </p>
              <p className="font-mono text-[0.8rem]">
                <span className="sr-only">fingerprint </span>
                {requirement.fingerprint}
              </p>
              <p className={prose}>
                {requirement.form}. checked with{" "}
                <Verifiers names={requirement.verifiers} />.
              </p>
              <Covers requirement={requirement} file={file} />
              <p className="font-mono text-[0.72rem]">
                <a href={requirement.certificate} className={linkClass}>
                  <span className="sr-only">{requirement.role}&nbsp;</span>
                  certificate
                </a>
              </p>
            </dd>
          </div>
        ))}
      </dl>
      <p className={`${prose} text-muted`}>
        these are not independent checks. the post-quantum signatures cover the
        whole published file, classical signature included, and every one of
        them rests on this site&apos;s origin until you compare the policy
        sha-256 with a copy you authenticated independently, as the post-quantum
        section describes.
      </p>
      <p className="flex flex-wrap gap-x-6 font-mono text-[0.72rem]">
        <a href="#verify" className={linkClass}>
          classical check
        </a>
        <a href="#post-quantum" className={linkClass}>
          post-quantum check
        </a>
      </p>
    </figure>
  )
}
