import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { execa } from "execa"
import { z } from "zod"

import {
  clearsignedCleartext,
  verifiedClearsigned,
  verifiedDetachedSignature,
} from "@/lib/openpgp-armor"
import {
  type CertificateFacts,
  type Checker,
  type ClearsignedOutcome,
  type SignatureOutcome,
  VerifierUnavailableError,
} from "@/lib/pqc/evaluate"
import type { IdentityRole } from "@/lib/pqc/policy"

export type SopTool = {
  readonly name: string
  readonly command: string
  readonly backend: readonly BackendRequirement[]
}

type Version = readonly [number, number, number]

type BackendRequirement = {
  readonly line: RegExp
  readonly minimum?: Version
  readonly reason: string
}

export const verifierFloors = {
  rpgp: [0, 21, 1],
  sequoia: [2, 5, 1],
  openssl: [3, 5, 0],
} as const satisfies Record<string, Version>

export function formatVersion(version: Version): string {
  return version.join(".")
}

const defaultSopTools: readonly SopTool[] = [
  {
    name: "rsopv (rPGP, RustCrypto)",
    command: "rsopv",
    backend: [
      {
        line: /^rpgp (\d+)\.(\d+)\.(\d+)$/mu,
        minimum: verifierFloors.rpgp,
        reason: `rPGP ${formatVersion(verifierFloors.rpgp)} or later`,
      },
      { line: /^- pqc: yes$/mu, reason: "rPGP's pqc feature" },
    ],
  },
  {
    name: "sqop (Sequoia, OpenSSL)",
    command: "sqop",
    backend: [
      {
        line: /^OpenSSL (\d+)\.(\d+)\.(\d+)/mu,
        minimum: verifierFloors.openssl,
        reason:
          "the OpenSSL 3.5 backend, so it is independent of rPGP's RustCrypto primitives",
      },
      {
        line: /^Sequoia (\d+)\.(\d+)\.(\d+)$/mu,
        minimum: verifierFloors.sequoia,
        reason: `Sequoia ${formatVersion(verifierFloors.sequoia)} or later`,
      },
    ],
  },
]

const timeout = 60_000

const inspectSchema = z.object({
  fingerprint: z.string(),
  version: z.number().int(),
  userIds: z.array(z.string()).optional(),
  keys: z.array(
    z.object({
      fingerprint: z.string(),
      algorithmId: z.number().int(),
      signing: z.boolean(),
      certification: z.boolean(),
      encryption: z.boolean(),
      expires: z.string().nullable().optional(),
    })
  ),
})

async function withFiles<T>(
  files: Record<string, Uint8Array>,
  run: (dir: string) => Promise<T>
): Promise<T> {
  const dir = await mkdtemp(join(tmpdir(), "fiona-pqc-"))
  try {
    for (const [name, bytes] of Object.entries(files)) {
      await writeFile(join(dir, name), bytes, { mode: 0o600 })
    }
    return await run(dir)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

function missingBinary(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ENOENT"
  )
}

const shellUnavailable = new Set([126, 127])

const instant = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})Z$/u

function verifications(stdout: string): {
  signers: string[]
  createdAt: string | undefined
} {
  const signers = new Set<string>()
  let createdAt: string | undefined
  for (const line of stdout.split("\n")) {
    const [time, signing, primary] = line.trim().split(/\s+/u)
    if (!time || !signing || !primary) continue
    signers.add(signing.toLowerCase())
    signers.add(primary.toLowerCase())
    const second = instant.exec(time.replace(/\.\d+Z$/u, "Z"))?.[1]
    if (second && (!createdAt || `${second}Z` > createdAt)) {
      createdAt = `${second}Z`
    }
  }
  return { signers: [...signers].sort(), createdAt }
}

type ToolResult =
  | { kind: "valid"; signers: string[]; createdAt: string | undefined }
  | { kind: "invalid"; detail: string }
  | { kind: "unavailable"; detail: string }

async function sopVerify(tool: SopTool, dir: string): Promise<ToolResult> {
  try {
    const result = await execa(
      tool.command,
      ["verify", join(dir, "signature"), join(dir, "certificate")],
      {
        inputFile: join(dir, "data"),
        reject: false,
        timeout,
        stripFinalNewline: true,
      }
    )
    if (result.failed && result.exitCode === undefined) {
      return missingBinary(result)
        ? { kind: "unavailable", detail: `${tool.name} is not installed` }
        : { kind: "unavailable", detail: `${tool.name} did not run` }
    }
    if (result.exitCode === 0) {
      const lines = result.stdout.split("\n").filter((line) => line.trim())
      const { signers, createdAt } = verifications(result.stdout)
      if (lines.length !== 1 || signers.length === 0 || !createdAt) {
        return {
          kind: "invalid",
          detail: `${tool.name} must report exactly one verification with a time, got ${lines.length}`,
        }
      }
      const mode = lines[0]?.trim().split(/\s+/u)[3]
      if (mode !== "mode:binary") {
        return {
          kind: "invalid",
          detail: `${tool.name} reports ${mode ?? "no mode"}; a published signature must be a binary (type 0x00) signature over the exact bytes`,
        }
      }
      return { kind: "valid", signers, createdAt }
    }
    return {
      kind: "invalid",
      detail: `${tool.name} exited ${result.exitCode}`,
    }
  } catch (error) {
    return {
      kind: "unavailable",
      detail: `${tool.name}: ${missingBinary(error) ? "not installed" : String(error)}`,
    }
  }
}

function atLeast(
  found: RegExpExecArray,
  minimum: readonly [number, number, number]
): boolean {
  const version = [1, 2, 3].map((group) => Number(found[group]))
  for (const [index, floor] of minimum.entries()) {
    const part = version[index] ?? 0
    if (part !== floor) return part > floor
  }
  return true
}

export function unmetBackend(
  tool: SopTool,
  extended: string
): string | undefined {
  for (const requirement of tool.backend) {
    const found = requirement.line.exec(extended)
    if (!found || (requirement.minimum && !atLeast(found, requirement.minimum)))
      return `${tool.name} needs ${requirement.reason}`
  }
  return undefined
}

async function backendProblem(tool: SopTool): Promise<string | undefined> {
  try {
    const { stdout } = await execa(tool.command, ["version", "--extended"], {
      timeout,
    })
    return unmetBackend(tool, stdout)
  } catch (error) {
    return `${tool.name}: ${missingBinary(error) ? "not installed" : String(error)}`
  }
}

export function sopTools(
  commands: readonly [string, string] = ["rsopv", "sqop"]
): SopTool[] {
  return defaultSopTools.map((tool, index) => ({
    ...tool,
    command: commands[index] ?? tool.command,
  }))
}

export function combineToolResults(
  results: readonly ToolResult[]
): SignatureOutcome {
  const unavailable = results.find((r) => r.kind === "unavailable")
  if (unavailable && unavailable.kind === "unavailable") return unavailable
  const valid = results.filter((r) => r.kind === "valid")
  if (valid.length === results.length) {
    const sets = valid.map(
      (r) => `${r.signers.join(",")}@${r.createdAt ?? "?"}`
    )
    const [first] = valid
    if (first && new Set(sets).size === 1)
      return {
        kind: "valid",
        signers: first.signers,
        createdAt: first.createdAt,
      }
    return {
      kind: "disagreement",
      detail: `signer sets differ: ${sets.join(" | ")}`,
    }
  }
  if (valid.length > 0) {
    return {
      kind: "disagreement",
      detail: results
        .map((r) => (r.kind === "invalid" ? r.detail : "valid"))
        .join("; "),
    }
  }
  return {
    kind: "invalid",
    detail: results
      .map((r) => (r.kind === "invalid" ? r.detail : r.kind))
      .join("; "),
  }
}

export function sopChecker(
  tools: readonly SopTool[] = defaultSopTools,
  inspector = "pqc-openpgp"
): Checker {
  let backendsChecked: Promise<string | undefined> | undefined
  const decoder = new TextDecoder("utf-8", { fatal: true })

  return {
    async inspectCertificate(
      _role: IdentityRole,
      certificate: Uint8Array
    ): Promise<CertificateFacts> {
      return withFiles({ certificate }, async (dir) => {
        const result = await execa(
          inspector,
          ["inspect", join(dir, "certificate")],
          { timeout, reject: false }
        )
        if (
          result.exitCode === undefined ||
          result.timedOut ||
          shellUnavailable.has(result.exitCode)
        ) {
          throw new VerifierUnavailableError(
            `${inspector} did not run: ${missingBinary(result) ? "not installed" : (result.shortMessage ?? "no exit status")}`
          )
        }
        if (result.exitCode !== 0) {
          throw new Error(
            `${inspector} rejected the certificate: ${result.stderr}`
          )
        }
        const facts = inspectSchema.parse(JSON.parse(result.stdout))
        return {
          fingerprint: facts.fingerprint.toLowerCase(),
          version: facts.version,
          userIds: facts.userIds,
          keys: facts.keys.map((key) => ({
            ...key,
            fingerprint: key.fingerprint.toLowerCase(),
          })),
        }
      })
    },

    async verifyDetached(
      role: IdentityRole,
      certificate: Uint8Array,
      data: Uint8Array,
      signature: Uint8Array
    ): Promise<SignatureOutcome> {
      if (role === "classical") {
        try {
          const verified = await verifiedDetachedSignature(
            data,
            decoder.decode(signature),
            decoder.decode(certificate)
          )
          return {
            kind: "valid",
            signers: [verified.signerFingerprint],
            createdAt: verified.signatureCreatedAt,
          }
        } catch (error) {
          return { kind: "invalid", detail: `OpenPGP.js: ${String(error)}` }
        }
      }
      backendsChecked ??= Promise.all(tools.map(backendProblem)).then(
        (problems) => problems.find(Boolean)
      )
      const problem = await backendsChecked
      if (problem) return { kind: "unavailable", detail: problem }
      return withFiles({ certificate, data, signature }, async (dir) =>
        combineToolResults(
          await Promise.all(tools.map((tool) => sopVerify(tool, dir)))
        )
      )
    },

    async verifyClearsigned(
      certificate: Uint8Array,
      artifact: Uint8Array
    ): Promise<ClearsignedOutcome> {
      try {
        const verified = await verifiedClearsigned(
          decoder.decode(artifact),
          decoder.decode(certificate)
        )
        const facts = await this.inspectCertificate("classical", certificate)
        return {
          kind: "valid",
          signers: [facts.fingerprint],
          createdAt: verified.signatureCreatedAt,
        }
      } catch (error) {
        return error instanceof VerifierUnavailableError
          ? { kind: "unavailable", detail: error.message }
          : { kind: "invalid", detail: `OpenPGP.js: ${String(error)}` }
      }
    },

    async clearsignedText(artifact: Uint8Array): Promise<string> {
      return clearsignedCleartext(decoder.decode(artifact))
    },
  }
}
