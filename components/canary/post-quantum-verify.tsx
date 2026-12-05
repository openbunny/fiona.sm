import type { CommandStep } from "@openbunny/react"
import type { ReactElement } from "react"

import type { IdentityRole, TrustPolicy } from "@/lib/pqc/policy"
import { policyPath } from "@/lib/pqc/policy"
import { freshWorkspaceStep } from "@/lib/canary/verify-commands"

export const postQuantumLead =
  "these steps check the post-quantum signatures without this site's code. they need curl, shasum, jq, gpg and two independent sop verifiers: sqop (sequoia-sop, on openssl 3.5 or later) and rsopv (rpgpie-sop, on rpgp 0.21.1 or later). a post-quantum signature counts only when both accept it."

export const postQuantumNote =
  "passing every step shows that each listed file carries valid signatures from every key the policy names, checked by two independent openpgp implementations. it proves no more than the sha-256 comparison in the second step: the policy, the certificates, the signatures and this page share one origin, and whoever controls that origin controls all of them unless the digest came from elsewhere. the steps keep no record between runs, so they cannot detect a rollback to an older policy or a replayed older signature; pqc verify --state can, from its second run on."

const continued = " \\\n  "
const chained = " &&\n"

function localName(path: string): string {
  const name = path.split("/").at(-1)
  if (!name) throw new Error(`policy path has no file name: ${path}`)
  return name
}

function fetchAll(
  origin: string,
  files: ReadonlyArray<readonly [string, string]>
): string {
  return [
    "curl -fsS --fail-early",
    ...files.map(([name, path]) => `-o ${name} ${origin}${path}`),
  ].join(continued)
}

export function postQuantumSteps(
  policy: TrustPolicy
): ReadonlyArray<CommandStep> {
  if (policy.phase === "legacy") {
    throw new Error("a legacy policy publishes no post-quantum signatures")
  }
  const origin = policy.origin
  const certificate = (role: IdentityRole) => `${role}.asc`
  const artifacts = policy.artifacts.map((artifact) => ({
    ...artifact,
    name: localName(artifact.path),
  }))
  const names = artifacts.map((artifact) => artifact.name)
  if (new Set(names).size !== names.length) {
    throw new Error(`policy artifacts share a file name: ${names.join(", ")}`)
  }
  const pinned = policy.identities.flatMap((identity) =>
    identity.certificateSha256 === null
      ? []
      : [`${identity.certificateSha256}  ${certificate(identity.role)}`]
  )
  const detached = artifacts.map((artifact) => ({
    artifact,
    signatures: Object.entries(artifact.signatures).map(([role, path]) => ({
      role: role as IdentityRole,
      path,
      file: `${artifact.name}.${role}.sig`,
    })),
  }))
  const clearsigned = artifacts.filter((artifact) =>
    artifact.signers.includes("classical")
  )

  const classicalFingerprint = (
    policy.identities.find((identity) => identity.role === "classical")
      ?.fingerprint ?? ""
  ).toUpperCase()
  return [
    freshWorkspaceStep,
    {
      command: `curl -fsS -o policy.json ${origin}${policyPath(policy.epoch)}`,
      comment: `fetch the trust policy for epoch ${policy.epoch}.`,
    },
    {
      command: "shasum -a 256 policy.json",
      comment:
        "compare the digest with the sha-256 published outside this site. the copy above comes from this origin and proves nothing on its own. stop on any difference.",
    },
    {
      command: "jq . policy.json",
      comment:
        "read the policy. every certificate digest, fingerprint and path below must match it; stop if one differs.",
    },
    {
      command: fetchAll(
        origin,
        policy.identities.map((identity) => [
          certificate(identity.role),
          identity.certificate,
        ])
      ),
      comment: "fetch the certificates the policy names.",
    },
    {
      command: `shasum -a 256 -c <<'EOF'\n${pinned.join("\n")}\nEOF`,
      comment:
        "check each certificate against its certificateSha256. every line must end in OK.",
    },
    {
      command: fetchAll(
        origin,
        detached.flatMap(({ artifact, signatures }) => [
          [artifact.name, artifact.path] as const,
          ...signatures.map(({ file, path }) => [file, path] as const),
        ])
      ),
      comment: "fetch each signed file and its detached signatures.",
    },
    ...detached.map(({ artifact, signatures }) => ({
      command: signatures
        .flatMap(({ role, file }) =>
          ["sqop", "rsopv"].map(
            (tool) =>
              `${tool} verify ${file} ${certificate(role)} < ${artifact.name}`
          )
        )
        .join(chained),
      comment: `verify ${artifact.path} with both implementations. each command must exit 0 and print one line that names the signer's fingerprint from policy.json, in either case, followed by mode:binary.`,
    })),
    ...(clearsigned.length === 0
      ? []
      : [
          {
            command: [
              `gpg --import ${certificate("classical")}`,
              ...clearsigned.map(
                (artifact) =>
                  `gpg --assert-signer ${classicalFingerprint} --verify ${artifact.name}`
              ),
            ].join(chained),
            comment:
              "check the classical signature on each clearsigned file. gpg exits with an error unless each carries a good signature by the classical key policy.json names (gnupg 2.4.1 or later).",
          },
        ]),
    {
      command: `: "\${POLICY_SHA256:?set POLICY_SHA256 to the digest published outside this site}" && bun run pqc verify --remote ${origin} --trust-anchor policy.json --trust-anchor-sha256 "$POLICY_SHA256" --state pqc-state.json`,
      comment:
        "optional, from a clone of this site's repository with policy.json copied in and sqop and rsopv on the path: run every check above at once. first set POLICY_SHA256 to the digest published outside this site, and keep pqc-state.json between runs.",
    },
  ]
}

export function PostQuantumLead(): ReactElement {
  return (
    <p className="font-display text-[0.92rem] leading-[1.7] text-pretty">
      {postQuantumLead}
    </p>
  )
}
