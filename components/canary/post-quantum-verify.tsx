import type { CommandStep } from "@/lib/content-types"

import {
  freshWorkspaceStep,
  verifiedTextCommand,
} from "@/lib/canary/verify-commands"
import type { IdentityRole, TrustPolicy } from "@/lib/pqc/policy"
import { policyPath } from "@/lib/pqc/policy"
import { formatVersion, verifierFloors } from "@/lib/pqc/verifier-floors"

export const postQuantumTools = `curl, shasum, jq, gpg (GnuPG 2.4.1 or later) and two independent SOP verifiers: sqop (sequoia-sop on Sequoia ${formatVersion(verifierFloors.sequoia)} or later and OpenSSL ${formatVersion(verifierFloors.openssl)} or later) and rsopv (rpgpie-sop on rPGP ${formatVersion(verifierFloors.rpgp)} or later). A post-quantum signature counts only when both accept it.`

export const postQuantumNote =
  "Passing every step shows that each listed file carries a valid signature from every key the policy names, the post-quantum ones each accepted by two OpenPGP implementations. It shows no more than the policy SHA-256 comparison does: the policy, the certificates, the signatures and this page share one origin, and whoever controls that origin controls all of them unless you authenticated the digest independently of it. It says nothing about whether the statement is true. The steps keep no record between runs, so they cannot detect a rollback to an older policy or a replayed older signature; pqc verify --state can, from its second run on."

export type PostQuantumStepGroups = {
  readonly policy: ReadonlyArray<CommandStep>
  readonly files: ReadonlyArray<CommandStep>
  readonly checks: ReadonlyArray<CommandStep>
  readonly state: CommandStep
}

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

export function postQuantumStepGroups(
  policy: TrustPolicy
): PostQuantumStepGroups {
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

  return {
    policy: [
      freshWorkspaceStep,
      {
        command: `curl -fsS -o policy.json ${origin}${policyPath(policy.epoch)}`,
        comment: `Fetch the trust policy for epoch ${policy.epoch}.`,
      },
      {
        command: "shasum -a 256 policy.json",
        comment:
          "Compare this digest with the policy SHA-256 you authenticated independently of this site. The copy this page shows comes from this origin and proves nothing on its own. Stop on any difference.",
      },
      {
        command: "jq . policy.json",
        comment:
          "Read the policy. Every certificate digest, fingerprint and path below must match it; stop if one differs.",
      },
      {
        command: fetchAll(
          origin,
          policy.identities.map((identity) => [
            certificate(identity.role),
            identity.certificate,
          ])
        ),
        comment: "Fetch the certificates the policy names.",
      },
      {
        command: `jq -r '.identities[] | select(.certificateSha256 != null) | "\\(.certificateSha256)  \\(.role).asc"' policy.json | shasum -a 256 -c`,
        comment:
          "Check each certificate against the certificateSha256 policy.json gives it, so the check rests on the digest compared above. Every line must end in OK.",
      },
    ],
    files: [
      {
        command: fetchAll(
          origin,
          detached.flatMap(({ artifact, signatures }) => [
            [artifact.name, artifact.path] as const,
            ...signatures.map(({ file, path }) => [file, path] as const),
          ])
        ),
        comment: "Fetch each signed file and its detached signatures.",
      },
    ],
    checks: [
      ...detached.map(({ artifact, signatures }) => ({
        command: signatures
          .flatMap(({ role, file }) =>
            ["sqop", "rsopv"].map(
              (tool) =>
                `${tool} verify ${file} ${certificate(role)} < ${artifact.name}`
            )
          )
          .join(chained),
        comment: `Verify ${artifact.path} with both implementations. Each command must exit 0 and print one line that names the signer's fingerprint from policy.json, in either case, followed by mode:binary.`,
      })),
      ...(clearsigned.length === 0
        ? []
        : [
            {
              command: [
                `gpg --import ${certificate("classical")}`,
                ...clearsigned.map((artifact) =>
                  verifiedTextCommand(
                    `"$(jq -r '.identities[] | select(.role == "classical") | .fingerprint' policy.json | tr a-f A-F)"`,
                    artifact.name
                  )
                ),
              ].join(chained),
              comment:
                "Check the classical signature on each clearsigned file. gpg exits with an error unless each carries a good signature by the classical key policy.json names (GnuPG 2.4.1 or later), and only then is that file's signed text saved beside it as <file>.signed.txt.",
            },
          ]),
    ],
    state: {
      command: `: "\${POLICY_SHA256:?set POLICY_SHA256 to the independently authenticated policy digest}" && nix develop .#agent -c fiona-run bun run pqc verify --require-current --remote ${origin} --trust-anchor lib/pqc/anchor/${policy.epoch}.json --trust-anchor-sha256 "$POLICY_SHA256" --state pqc-state.json`,
      comment:
        "From the reviewed checkout with its locked dependencies installed, set POLICY_SHA256 to the digest you authenticated independently. The Nix environment supplies pqc-openpgp, rsopv and sqop. Keep pqc-state.json in a private directory. After the first success, add --require-existing-state on every run so a missing file fails monitoring.",
    },
  }
}
