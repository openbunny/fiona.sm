import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"

import { execa } from "execa"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { finalize, planActivation, writeStaging } from "@/lib/pqc/ceremony"
import { sopChecker } from "@/lib/pqc/checker"
import { type Evaluation, evaluate } from "@/lib/pqc/evaluate"
import {
  type ParsedPolicy,
  type TrustPolicy,
  parsePolicy,
  serializePolicy,
} from "@/lib/pqc/policy"
import { localSite } from "@/lib/pqc/site"

let work: string
let site: string
let staging: string
let anchorDir: string
let anchor: ParsedPolicy
let classicalFingerprint: string
let signaturePaths: Record<"composite" | "hash-based", string>
const keys: Record<string, string> = {}
const now = new Date()

async function run(
  command: string,
  args: string[],
  input: string | Uint8Array = new Uint8Array()
): Promise<Uint8Array> {
  const result = await execa(command, args, {
    input,
    encoding: "buffer",
    timeout: 120_000,
  })
  return result.stdout
}

async function put(root: string, path: string, bytes: Uint8Array | string) {
  await mkdir(dirname(join(root, path)), { recursive: true })
  await writeFile(join(root, path), bytes)
}

async function signFile(tool: string, key: string, file: string) {
  return run(tool, ["sign", key], await readFile(file))
}

function codes(evaluation: Evaluation) {
  return evaluation.findings
    .filter((f) => f.severity === "error")
    .map((f) => f.code)
}

beforeAll(async () => {
  work = await mkdtemp(join(tmpdir(), "pqc-integration-"))
  site = join(work, "site")
  staging = join(work, "staging")
  anchorDir = join(work, "anchor")
  await mkdir(site, { mode: 0o700 })
  await mkdir(anchorDir)
  keys["classical"] = join(work, "classical.key")
  await writeFile(
    keys["classical"],
    await run("sqop", [
      "generate-key",
      "--profile",
      "default",
      "TEST-ONLY classical <test@invalid>",
    ]),
    { mode: 0o600 }
  )
  const classicalCert = await run(
    "sqop",
    ["extract-cert"],
    await readFile(keys["classical"])
  )
  await put(site, "/fiona.asc", classicalCert)
  await writeFile(join(work, "classical.cert"), classicalCert)
  const inspected = JSON.parse(
    new TextDecoder().decode(
      await run("pqc-openpgp", ["inspect", join(work, "classical.cert")])
    )
  ) as { fingerprint: string }
  classicalFingerprint = inspected.fingerprint.toLowerCase()
  for (const [name, body] of [
    ["/canary.asc", "TEST-ONLY canary statement\n"],
    ["/posts.asc", "TEST-ONLY post manifest\n"],
  ] as const) {
    await put(
      site,
      name,
      await run(
        "sqop",
        ["inline-sign", "--as", "clearsigned", keys["classical"]],
        body
      )
    )
  }
  for (const [role, profile] of [
    ["composite", "mldsa87-ed448"],
    ["hash-based", "slhdsa-shake256s"],
  ] as const) {
    keys[role] = join(work, `${role}.key`)
    await run("pqc-openpgp", [
      "generate",
      "--profile",
      profile,
      "--userid",
      `TEST-ONLY ${role} <test@invalid>`,
      "--key-out",
      keys[role],
      "--cert-out",
      join(work, `${role}.cert`),
      "--test-only",
    ])
  }
  const legacy: TrustPolicy = {
    type: "fiona.sm/crypto-policy",
    version: 1,
    origin: "https://fiona.sm",
    epoch: 0,
    phase: "legacy",
    predecessor: null,
    issued:
      new Date(now.getTime() - 86_400_000).toISOString().slice(0, 19) + "Z",
    expires:
      new Date(now.getTime() + 100 * 86_400_000).toISOString().slice(0, 19) +
      "Z",
    identities: [
      {
        role: "classical",
        fingerprint: classicalFingerprint,
        algorithm: 22,
        certificate: "/fiona.asc",
        certificateSha256: null,
      },
    ],
    artifacts: [
      { path: "/canary.asc", signers: ["classical"], signatures: {} },
      { path: "/posts.asc", signers: ["classical"], signatures: {} },
    ],
    policySigners: ["classical"],
  }
  anchor = parsePolicy(new TextEncoder().encode(serializePolicy(legacy)))
  await writeFile(join(anchorDir, "0.json"), anchor.bytes)
  await writeFile(
    join(anchorDir, "pin.json"),
    JSON.stringify({ epoch: 0, sha256: anchor.sha256 })
  )

  const plan = await planActivation({
    anchor,
    identities: [
      {
        role: "composite",
        certificate: await readFile(join(work, "composite.cert")),
      },
      {
        role: "hash-based",
        certificate: await readFile(join(work, "hash-based.cert")),
      },
    ],
    phase: "dual",
    issued: legacy.issued,
    expires: legacy.expires,
    checker: sopChecker(),
    allowTestOnly: true,
    classicalCertificate: await readFile(join(site, "fiona.asc")),
  })
  const canary = plan.policy.policy.artifacts.find(
    (artifact) => artifact.path === "/canary.asc"
  )
  signaturePaths = {
    composite: canary?.signatures.composite ?? "",
    "hash-based": canary?.signatures["hash-based"] ?? "",
  }
  await mkdir(staging, { mode: 0o700 })
  await writeStaging(staging, plan)
  for (const step of plan.steps) {
    const source = step.input.startsWith("/crypto/")
      ? join(staging, step.input)
      : join(site, step.input)
    const key = keys[step.signer.role]
    if (!key) throw new Error(`no TEST-ONLY key for ${step.signer.role}`)
    await put(staging, step.output, await signFile("sqop", key, source))
  }
}, 300_000)

afterAll(async () => {
  await rm(work, { recursive: true, force: true })
})

describe("RFC 9980 activation with two independent implementations", () => {
  it("authenticates the staged dual-phase policy and finalizes it", async () => {
    const { overlaySite } = await import("@/lib/pqc/ceremony")
    const evaluation = await evaluate({
      anchor,
      reader: overlaySite(staging, site),
      checker: sopChecker(),
      now,
    })
    expect(codes(evaluation)).toEqual([])
    expect(evaluation.status).toBe("authenticated")
    expect(evaluation.epoch).toBe(1)
    const promoted = await finalize(staging, site, anchorDir, evaluation)
    expect(promoted.length).toBeGreaterThanOrEqual(9)
    const pin = JSON.parse(
      await readFile(join(anchorDir, "pin.json"), "utf8")
    ) as { epoch: number }
    expect(pin.epoch).toBe(1)
    const published = await evaluate({
      anchor,
      reader: localSite(site),
      checker: sopChecker(),
      now,
    })
    expect(published.status).toBe("authenticated")
  }, 300_000)

  it("rejects a stripped SLH-DSA signature", async () => {
    const path = join(site, signaturePaths["hash-based"])
    const saved = await readFile(path)
    await rm(path)
    try {
      const evaluation = await evaluate({
        anchor,
        reader: localSite(site),
        checker: sopChecker(),
        now,
      })
      expect(codes(evaluation)).toEqual(["MISSING_SIGNATURE"])
    } finally {
      await writeFile(path, saved)
    }
  }, 300_000)

  it("rejects a canary changed after signing", async () => {
    const path = join(site, "/canary.asc")
    const saved = await readFile(path)
    await writeFile(
      path,
      new TextDecoder()
        .decode(saved)
        .replace("TEST-ONLY canary", "TEST-ONLY forged")
    )
    try {
      const evaluation = await evaluate({
        anchor,
        reader: localSite(site),
        checker: sopChecker(),
        now,
      })
      expect(codes(evaluation)).toEqual(
        expect.arrayContaining(["INVALID_SIGNATURE"])
      )
      expect(evaluation.status).toBe("failed")
    } finally {
      await writeFile(path, saved)
    }
  }, 300_000)

  it("rejects a composite signature from a key outside the policy", async () => {
    const rogueKey = join(work, "rogue.key")
    await run("pqc-openpgp", [
      "generate",
      "--profile",
      "mldsa87-ed448",
      "--userid",
      "TEST-ONLY rogue <test@invalid>",
      "--key-out",
      rogueKey,
      "--cert-out",
      join(work, "rogue.cert"),
      "--test-only",
    ])
    const path = join(site, signaturePaths.composite)
    const saved = await readFile(path)
    await writeFile(
      path,
      await signFile("sqop", rogueKey, join(site, "/canary.asc"))
    )
    try {
      const evaluation = await evaluate({
        anchor,
        reader: localSite(site),
        checker: sopChecker(),
        now,
      })
      expect(codes(evaluation)).toEqual(["INVALID_SIGNATURE"])
    } finally {
      await writeFile(path, saved)
    }
    const certPath = (await import("@/lib/pqc/ceremony")).certificatePath
    const published = await evaluate({
      anchor,
      reader: localSite(site),
      checker: sopChecker(),
      now,
    })
    expect(published.status).toBe("authenticated")
    expect(certPath("x", "y")).toBe("/crypto/keys/x/y.asc")
  }, 300_000)
})

describe("the printed ceremony commands", () => {
  it("run verbatim at a terminal and produce signatures both implementations accept", async () => {
    const { signingCommands } = await import("@/lib/pqc/ceremony")
    const password = "correct horse battery staple"
    const encrypted: Partial<Record<"composite" | "hash-based", string>> = {}
    for (const [role, profile] of [
      ["composite", "mldsa87-ed448"],
      ["hash-based", "slhdsa-shake256s"],
    ] as const) {
      encrypted[role] = join(work, `${role}.encrypted.key`)
      await execa(
        "bash",
        [
          "-c",
          `pqc-openpgp generate --profile ${profile} --userid "fixture ${role} <fixture@invalid>" --key-out ${encrypted[role]} --cert-out ${join(work, `${role}.encrypted.asc`)} --password-file /dev/fd/3 3< <(printf %s "${password}")`,
        ],
        { timeout: 120_000 }
      )
    }
    const freshStaging = join(work, "printed-staging")
    await mkdir(freshStaging, { mode: 0o700 })
    const plan = await planActivation({
      anchor,
      identities: [
        {
          role: "composite",
          certificate: await readFile(join(work, "composite.encrypted.asc")),
        },
        {
          role: "hash-based",
          certificate: await readFile(join(work, "hash-based.encrypted.asc")),
        },
      ],
      phase: "dual",
      issued: anchor.policy.issued,
      expires: anchor.policy.expires,
      checker: sopChecker(),
      classicalCertificate: await readFile(join(site, "fiona.asc")),
      allowTestOnly: true,
    })
    await writeStaging(freshStaging, plan)
    const pqSteps = plan.steps.filter(
      (step) => step.signer.role !== "classical"
    )
    const commands = signingCommands(plan, freshStaging, site, {
      incoming: encrypted,
    }).filter((command) => command.startsWith("sqop sign"))
    expect(commands).toHaveLength(pqSteps.length)
    for (const command of commands) {
      expect(command).toContain("< /dev/tty")
      const script = [
        "set timeout 120",
        `spawn bash -c {${command}}`,
        'expect "password: "',
        `send -- "${password}\\r"`,
        "expect eof",
        "lassign [wait] pid spawnid os_error value",
        "exit $value",
      ].join("\n")
      await execa("expect", ["-c", script], { timeout: 180_000 })
    }
    const failures: string[] = []
    for (const step of pqSteps) {
      const certificate = await readFile(
        join(work, `${step.signer.role}.encrypted.asc`)
      )
      const data = await readFile(
        step.input.startsWith("/crypto/")
          ? join(freshStaging, step.input)
          : join(site, step.input)
      )
      const signature = await readFile(join(freshStaging, step.output))
      const outcome = await sopChecker().verifyDetached(
        step.signer.role,
        certificate,
        data,
        signature
      )
      if (outcome.kind !== "valid")
        failures.push(`${step.output}: ${outcome.kind}`)
    }
    expect(failures).toEqual([])
  }, 600_000)
})
