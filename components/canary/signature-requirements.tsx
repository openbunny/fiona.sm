import type { ReactElement, ReactNode } from "react"

import { roleHeading } from "@/components/canary/role-heading"
import { proseClass } from "@/components/prose"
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

const linkClass = "link inline-flex min-h-6 items-center"

function form(signature: SignatureForm, algorithm: string): string {
  if (signature === "clearsignature")
    return "The clearsignature inside the file"
  const parts = algorithm.split("+")
  if (parts.length === 1) return "One detached signature"
  return `One detached signature with ${String(parts.length)} parts, ${parts.join(" and ")}; every part must verify`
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
      <p className={proseClass}>
        It covers the statement text between the armor headers and{" "}
        <code>-----BEGIN PGP SIGNATURE-----</code>, after the canonicalisation
        of{" "}
        <a
          href="https://www.rfc-editor.org/rfc/rfc9580.html#section-7"
          className="link"
        >
          RFC 9580 §7
        </a>
        : dash-escapes removed, trailing whitespace dropped, line endings
        normalised. The armor headers are not signed.
      </p>
    )
  }
  return (
    <p className={proseClass}>
      It covers every byte of <code>{file}</code> as published, from{" "}
      <code>-----BEGIN PGP SIGNED MESSAGE-----</code> to{" "}
      <code>-----END PGP SIGNATURE-----</code>, the classical signature
      included.{" "}
      {requirement.signaturePath === undefined ? null : (
        <a href={requirement.signaturePath} className={linkClass}>
          Signature file{" "}
          <span className="sr-only">of the {requirement.role} key</span>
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
      <code>{verifier}</code>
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
      <figcaption className={proseClass}>
        Under the {policy.policy.phase} policy, epoch{" "}
        {String(policy.policy.epoch)}, <code>{file}</code> needs{" "}
        <strong>{String(requirements.length)} signatures</strong>, checked in{" "}
        <strong>{String(runs)} verifier runs</strong>. Every run must succeed:
        this is not a threshold, and one failure rejects the file. A
        post-quantum signature counts only when both <code>sqop</code> and{" "}
        <code>rsopv</code> accept it.
      </figcaption>
      <dl className="flex flex-col gap-8">
        {requirements.map((requirement) => (
          <div
            key={requirement.role}
            className="flex flex-col gap-2 border-t border-line pt-5"
          >
            <dt className="label">{roleHeading[requirement.role]}</dt>
            <dd className="flex min-w-0 flex-col gap-2">
              <p className="font-mono text-[0.9375rem]">
                {requirement.algorithm}, OpenPGP algorithm{" "}
                {String(requirement.algorithmId)}
              </p>
              <p
                tabIndex={0}
                className="min-w-0 overflow-x-auto font-mono text-[0.9375rem] whitespace-nowrap text-ink-mid"
              >
                <span className="sr-only">
                  Fingerprint {requirement.fingerprint}
                </span>
                <span aria-hidden="true">{requirement.fingerprint}</span>
              </p>
              <p className={proseClass}>
                {requirement.form}. Checked with{" "}
                <Verifiers names={requirement.verifiers} />.
              </p>
              <Covers requirement={requirement} file={file} />
              <p className="font-mono text-[0.9375rem]">
                <a href={requirement.certificate} className={linkClass}>
                  Certificate{" "}
                  <span className="sr-only">of the {requirement.role} key</span>
                </a>
              </p>
            </dd>
          </div>
        ))}
      </dl>
      <p className={`${proseClass} text-muted`}>
        These are not independent checks. The post-quantum signatures cover the
        whole published file, classical signature included, and every one of
        them rests on this site&apos;s origin until you compare the policy
        SHA-256 with a copy you authenticated independently, as the post-quantum
        section describes.
      </p>
      <p className="flex flex-wrap gap-x-6 font-mono text-[0.9375rem]">
        <a href="#verify" className={linkClass}>
          Classical check
        </a>
        <a href="#post-quantum" className={linkClass}>
          Post-quantum check
        </a>
      </p>
    </figure>
  )
}
