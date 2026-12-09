/** @vitest-environment jsdom */

import { spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import type { CommandStep } from "@openbunny/react"
import { describe, expect, it } from "vitest"

import {
  postQuantumNote,
  postQuantumStepGroups,
  postQuantumTools,
} from "@/components/canary/post-quantum-verify"
import { loadAnchor, loadRoot } from "@/lib/pqc/anchor"
import { sopTools, unmetBackend } from "@/lib/pqc/checker"
import type { TrustPolicy } from "@/lib/pqc/policy"
import { policyPath } from "@/lib/pqc/policy"

const { policy } = loadAnchor()

const literals = ["OK", "certificateSha256", "POLICY_SHA256"]

function postQuantumSteps(subject: TrustPolicy): ReadonlyArray<CommandStep> {
  const groups = postQuantumStepGroups(subject)
  return [...groups.policy, ...groups.files, ...groups.checks, groups.state]
}

function commandsOf(subject: TrustPolicy): string {
  return postQuantumSteps(subject)
    .map((step) => step.command)
    .join("\n")
}

function baseName(path: string): string {
  return path.split("/").at(-1) ?? ""
}

describe("postQuantumSteps for the pinned policy", () => {
  it("is rendered only because the pinned policy is activated", () => {
    expect(policy.phase).not.toBe("legacy")
  })

  it("fetches the pinned epoch's policy from the policy's own origin", () => {
    const [workspace, first] = postQuantumSteps(policy)
    expect(workspace?.command).toBe(
      'workdir="$(mktemp -d)" && cd "$workdir" && export GNUPGHOME="$workdir/gnupg" && mkdir -m 700 "$GNUPGHOME"'
    )
    expect(first?.command).toBe(
      `curl -fsS -o policy.json ${policy.origin}${policyPath(policy.epoch)}`
    )
  })

  it("fetches every certificate the policy names and checks it against policy.json, not a digest baked into the page", () => {
    const commands = commandsOf(policy)
    for (const identity of policy.identities) {
      expect(commands).toContain(
        `-o ${identity.role}.asc ${policy.origin}${identity.certificate}`
      )
      expect(commands).not.toContain(
        `${String(identity.certificateSha256)}  ${identity.role}.asc`
      )
    }
    expect(commands).toContain(
      `jq -r '.identities[] | select(.certificateSha256 != null) | "\\(.certificateSha256)  \\(.role).asc"' policy.json | shasum -a 256 -c`
    )
  })

  it.skipIf(!existsSync("/usr/bin/jq") && !existsSync("/opt/homebrew/bin/jq"))(
    "accepts certificates that match policy.json and rejects one that does not",
    () => {
      const dir = mkdtempSync(join(tmpdir(), "pq-recipe-"))
      try {
        writeFileSync(join(dir, "composite.asc"), "composite")
        writeFileSync(
          join(dir, "policy.json"),
          JSON.stringify({
            identities: [
              {
                role: "composite",
                certificateSha256: createHash("sha256")
                  .update("composite")
                  .digest("hex"),
              },
              { role: "classical", certificateSha256: null },
            ],
          })
        )
        const step = postQuantumSteps(policy).find((candidate) =>
          candidate.command.startsWith("jq -r '.identities[]")
        )
        const shell = (command: string) =>
          spawnSync("/bin/bash", ["-c", command], {
            cwd: dir,
            encoding: "utf8",
            env: {
              ...process.env,
              PATH: [
                process.env["PATH"],
                "/usr/bin",
                "/bin",
                "/opt/homebrew/bin",
              ]
                .filter((entry): entry is string => Boolean(entry))
                .join(":"),
            },
          })
        expect(shell(step?.command ?? "false").status).toBe(0)
        writeFileSync(join(dir, "composite.asc"), "tampered")
        expect(shell(step?.command ?? "false").status).not.toBe(0)
      } finally {
        rmSync(dir, { recursive: true, force: true })
      }
    }
  )

  it("stops every multi-file download at its first failure", () => {
    const downloads = postQuantumSteps(policy)
      .map((step) => step.command)
      .filter((command) => command.split(" -o ").length > 2)
    expect(downloads.length).toBeGreaterThan(0)
    for (const command of downloads) {
      expect(command.startsWith("curl -fsS --fail-early")).toBe(true)
    }
  })

  it("verifies every detached signature with both sop implementations", () => {
    const commands = commandsOf(policy)
    for (const artifact of policy.artifacts) {
      const name = baseName(artifact.path)
      expect(commands).toContain(`-o ${name} ${policy.origin}${artifact.path}`)
      for (const [role, path] of Object.entries(artifact.signatures)) {
        const file = `${name}.${role}.sig`
        expect(commands).toContain(`-o ${file} ${policy.origin}${path}`)
        for (const tool of ["sqop", "rsopv"]) {
          expect(commands).toContain(
            `${tool} verify ${file} ${role}.asc < ${name}`
          )
        }
      }
    }
  })

  it("checks the classical signature of every artifact the classical key signs and names its signed text only after the check passes", () => {
    const commands = commandsOf(policy)
    for (const artifact of policy.artifacts) {
      if (artifact.signers.includes("classical")) {
        const name = baseName(artifact.path)
        expect(commands).toContain(
          `gpg --assert-signer "$(jq -r '.identities[] | select(.role == "classical") | .fingerprint' policy.json | tr a-f A-F)" --output ${name}.unverified.txt --decrypt ${name} && mv ${name}.unverified.txt ${name}.signed.txt`
        )
      }
    }
    expect(commands).not.toMatch(/gpg [^\n]*--verify/u)
  })

  it("passes the reader's own policy and digest to the repository checker", () => {
    expect(postQuantumSteps(policy).at(-1)?.command).toBe(
      `: "\${POLICY_SHA256:?set POLICY_SHA256 to the independently authenticated policy digest}" && nix develop .#agent -c fiona-run bun run pqc verify --require-current --remote ${policy.origin} --trust-anchor lib/pqc/anchor/${policy.epoch}.json --trust-anchor-sha256 "$POLICY_SHA256" --state pqc-state.json`
    )
  })
})

describe("postQuantumSteps for another epoch", () => {
  const later: TrustPolicy = {
    ...policy,
    epoch: policy.epoch + 41,
    identities: policy.identities.map((identity) => ({
      ...identity,
      certificate: `/crypto/keys/${identity.fingerprint}/${"e".repeat(64)}.asc`,
      certificateSha256: "e".repeat(64),
    })),
  }

  it("derives every path and digest from the policy it is given", () => {
    const steps = postQuantumSteps(later)
    const commands = commandsOf(later)

    expect(steps[1]?.command).toContain(policyPath(later.epoch))
    expect(steps[1]?.comment).toContain(`epoch ${later.epoch}`)
    expect(commands).not.toContain(policyPath(policy.epoch))
    for (const identity of policy.identities) {
      expect(commands).not.toContain(String(identity.certificateSha256))
    }
  })
})

describe("postQuantumSteps for a legacy policy", () => {
  it("refuses, since nothing post-quantum is published", () => {
    expect(() => postQuantumSteps(loadRoot().policy)).toThrow(/legacy/)
  })
})

describe("post-quantum prose", () => {
  it("is lowercase apart from literal tool output and policy keys", () => {
    const prose = [
      postQuantumTools,
      postQuantumNote,
      ...postQuantumSteps(policy).map((step) => step.comment),
    ]
    for (const text of prose) {
      const stripped = literals.reduce(
        (rest, literal) => rest.replaceAll(literal, ""),
        text
      )
      expect(stripped, text).not.toMatch(/[A-Z]/)
    }
  })

  it("states the verifier floors the checker enforces", () => {
    const stated = (name: string) => {
      const found = new RegExp(
        `${name} (\\d+)\\.(\\d+)\\.(\\d+) or later`,
        "u"
      ).exec(postQuantumTools)
      if (!found) throw new Error(`the tool list states no ${name} floor`)
      const [major = 0, minor = 0, patch = 0] = found.slice(1).map(Number)
      const below =
        patch > 0
          ? [major, minor, patch - 1]
          : minor > 0
            ? [major, minor - 1, 999]
            : [major - 1, 999, 999]
      return { at: `${major}.${minor}.${patch}`, below: below.join(".") }
    }
    const [rsopv, sqop] = sopTools()
    if (!rsopv || !sqop) throw new Error("the checker lacks a sop tool")
    const rpgp = stated("rpgp")
    const sequoia = stated("sequoia")
    const openssl = stated("openssl")
    expect(unmetBackend(rsopv, `rpgp ${rpgp.at}\n- pqc: yes`)).toBeUndefined()
    expect(
      unmetBackend(sqop, `OpenSSL ${openssl.at}\nSequoia ${sequoia.at}`)
    ).toBeUndefined()
    expect(unmetBackend(rsopv, `rpgp ${rpgp.below}\n- pqc: yes`)).toBeDefined()
    expect(
      unmetBackend(sqop, `OpenSSL ${openssl.at}\nSequoia ${sequoia.below}`)
    ).toBeDefined()
    expect(
      unmetBackend(sqop, `OpenSSL ${openssl.below}\nSequoia ${sequoia.at}`)
    ).toBeDefined()
  })

  it("names no fingerprint or epoch-specific path in prose", () => {
    const prose = [
      postQuantumTools,
      postQuantumNote,
      ...postQuantumSteps(policy).map((step) => step.comment),
    ].join("\n")
    for (const identity of policy.identities) {
      expect(prose).not.toContain(identity.fingerprint)
    }
    expect(prose).not.toContain(policyPath(policy.epoch))
  })
})

describe("postQuantumStepGroups", () => {
  it("puts the policy digest comparison before any signature check", () => {
    const groups = postQuantumStepGroups(policy)
    const commands = groups.policy.map((step) => step.command)
    expect(commands).toContain("shasum -a 256 policy.json")
    expect(groups.files.map((step) => step.command).join("\n")).not.toMatch(
      /verify/
    )
  })

  it("requires gpg, sqop and rsopv in the required checks", () => {
    const checks = postQuantumStepGroups(policy)
      .checks.map((step) => step.command)
      .join("\n")
    expect(checks).toContain("sqop verify")
    expect(checks).toContain("rsopv verify")
    expect(checks).toContain("gpg --assert-signer")
  })

  it("keeps the remembered-state run out of the required checks", () => {
    const groups = postQuantumStepGroups(policy)
    expect(groups.state.command).toContain("--state pqc-state.json")
    expect(groups.checks.map((step) => step.command).join("\n")).not.toContain(
      "pqc verify"
    )
  })
})
