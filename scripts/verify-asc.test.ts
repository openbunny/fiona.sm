import { createHash } from "node:crypto"
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { execa } from "execa"
import {
  createCleartextMessage,
  generateKey,
  sign,
  type PrivateKey,
  type PublicKey,
} from "openpgp"
import { afterEach, describe, expect, it } from "vitest"

import { canary } from "@/lib/canary/canary"
import { archiveKeyName } from "@/lib/canary/canary-history"
import { buildCanaryPlaintext } from "@/lib/renew/canary-text"
import { formatLongDate, formatLongDateTime } from "@/lib/iso-date"
import { canonicalArmor } from "@/lib/openpgp-armor"

import { loadAnchor } from "@/lib/pqc/anchor"
import { serializePolicy } from "@/lib/pqc/policy"

const root = process.cwd()
const script = join(root, "scripts/verify-asc.ts")
const signedOn = canary.signedOn
const timeout = 120_000
const fixtures: string[] = []

afterEach(() => {
  for (const dir of fixtures.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

function fixtureRoot(): string {
  const dir = mkdtempSync(join(tmpdir(), "verify-asc-"))
  fixtures.push(dir)
  cpSync(join(root, "lib/pqc/anchor"), join(dir, "lib/pqc/anchor"), {
    recursive: true,
  })

  mkdirSync(join(dir, "public/.well-known"), { recursive: true })
  mkdirSync(join(dir, "public/canary"), { recursive: true })
  for (const name of [
    "public/fiona.asc",
    "public/canary.asc",
    "public/posts.asc",
    "public/.well-known/security.txt",
  ]) {
    cpSync(join(root, name), join(dir, name))
  }

  return dir
}

function withPublishedHistory(dir: string): string {
  const publishedCanaryDir = join(root, "public/canary")
  if (!existsSync(publishedCanaryDir)) {
    return dir
  }

  for (const name of readdirSync(publishedCanaryDir)) {
    cpSync(join(publishedCanaryDir, name), join(dir, "public/canary", name))
  }

  return dir
}

function archive(dir: string, statement: string, key?: string): void {
  writeFileSync(join(dir, "public/canary", `${signedOn}.asc`), statement)
  if (key !== undefined) {
    writeFileSync(join(dir, "public/canary", archiveKeyName(signedOn)), key)
  }
}

async function runVerify(
  cwd: string
): Promise<{ exitCode: number | undefined; stdout: string; stderr: string }> {
  const fixtureConfig = join(cwd, "fixture-canary.ts")
  const args = existsSync(fixtureConfig) ? ["--preload", fixtureConfig] : []
  const result = await execa("bun", ["run", ...args, script], {
    cwd,
    reject: false,
  })
  return {
    exitCode: result.exitCode,
    stdout: String(result.stdout),
    stderr: String(result.stderr),
  }
}

async function clearsigned(
  text: string,
  signingKeys: PrivateKey,
  date?: Date
): Promise<string> {
  return canonicalArmor(
    await sign({
      message: await createCleartextMessage({ text }),
      signingKeys,
      ...(date === undefined ? {} : { date }),
    })
  )
}

async function keyArmor(key: PublicKey): Promise<string> {
  return canonicalArmor(key.armor())
}

async function foreignStatement(): Promise<{
  statement: string
  key: string
  fingerprint: string
}> {
  const pair = await generateKey({
    type: "ecc",
    curve: "ed25519Legacy",
    userIDs: [{ name: canary.name, email: canary.email }],
    format: "object",
    date: new Date("1998-01-01T00:00:00Z"),
  })
  const text = [
    `I am ${canary.name} <${canary.email}>.`,
    "",
    "This is a PGP key canary.",
    "",
    `As of ${formatLongDate(signedOn)} 12:00 UTC:`,
    "",
    "1. I have sole control of the private key.",
    "",
  ].join("\n")
  return {
    statement: await clearsigned(text, pair.privateKey),
    key: await keyArmor(pair.publicKey),
    fingerprint: pair.publicKey.getFingerprint().toUpperCase(),
  }
}

const wellKnownHref = "/.well-known/security.txt"

type SignedFields = {
  readonly canonical?: readonly string[]
  readonly encryption?: readonly string[]
  readonly mailFingerprint?: string
}

function signedSecurityTxt(fields: SignedFields): string {
  return [
    `Contact: mailto:${canary.email}`,
    `Expires: ${canary.renewBy}T23:59:59.000Z`,
    ...(fields.encryption ?? [
      `Encryption: ${canary.siteOrigin}${canary.publicKeyHref}`,
    ]),
    `Encryption: openpgp4fpr:${fields.mailFingerprint ?? canary.fingerprint.toLowerCase()}`,
    ...(fields.canonical ?? [
      `Canonical: ${canary.siteOrigin}${wellKnownHref}`,
    ]),
  ].join("\n")
}

async function securityTxtDeclaring(
  dir: string,
  fields: SignedFields
): Promise<void> {
  const pair = await generateKey({
    type: "ecc",
    curve: "ed25519Legacy",
    userIDs: [{ name: canary.name, email: canary.email }],
    format: "object",
    date: new Date("2026-01-01T00:00:00Z"),
  })

  writeFileSync(join(dir, "public/fiona.asc"), await keyArmor(pair.publicKey))
  writeFileSync(
    join(dir, "public/.well-known/security.txt"),
    await clearsigned(signedSecurityTxt(fields), pair.privateKey)
  )
}

function canonicalFailures(stderr: string): string[] {
  return stderr
    .split("\n")
    .filter((line) => line.includes("public/.well-known/security.txt"))
    .filter(
      (line) => line.includes("Canonical") || line.includes("canonical origin")
    )
}

function publicKeyFailures(stderr: string): string[] {
  return stderr
    .split("\n")
    .filter((line) => line.includes("public/.well-known/security.txt"))
    .filter(
      (line) =>
        line.includes("Encryption") || line.includes("public key location")
    )
}

async function statementWithMismatchedSignatureTime(): Promise<{
  statement: string
  key: string
}> {
  const signedAt = new Date("2024-01-02T03:04:05Z")
  const pair = await generateKey({
    type: "ecc",
    curve: "ed25519Legacy",
    userIDs: [{ name: canary.name, email: canary.email }],
    format: "object",
    date: signedAt,
  })
  const text = [
    `I am ${canary.name} <${canary.email}>.`,
    "",
    `As of ${formatLongDateTime(canary.signedAt)}:`,
    "",
  ].join("\n")
  return {
    statement: await clearsigned(text, pair.privateKey, signedAt),
    key: await keyArmor(pair.publicKey),
  }
}

function sha256Hex(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex")
}

function chainFailures(stderr: string): string[] {
  return stderr
    .split("\n")
    .filter(
      (line) =>
        line.includes("chains to sha256:") ||
        line.includes('carries no "previous statement')
    )
}

function armorFailure(source: string, line?: number): unknown {
  const escaped = source.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")
  const at = line === undefined ? "" : ` at line ${String(line)} `
  return expect.stringMatching(
    new RegExp(`^${escaped} is not byte-identical to its canonical armor${at}`)
  )
}

function archivePath(dir: string, isoDate: string): string {
  return join(dir, "public/canary", `${isoDate}.asc`)
}

type SignedChain = ReadonlyMap<string, string>

async function signedChain(
  dir: string,
  signedOnDates: readonly string[],
  rootHash?: string
): Promise<SignedChain> {
  const pair = await generateKey({
    type: "ecc",
    curve: "ed25519Legacy",
    userIDs: [{ name: canary.name, email: canary.email }],
    format: "object",
    date: new Date("2026-01-01T00:00:00Z"),
  })
  writeFileSync(join(dir, "public/fiona.asc"), await keyArmor(pair.publicKey))

  const statements = new Map<string, string>()
  let previousStatementHash = rootHash

  for (const isoDate of [...signedOnDates].sort()) {
    const signedAt = `${isoDate}T12:00:00Z`
    const statement = await clearsigned(
      buildCanaryPlaintext({
        name: canary.name,
        email: canary.email,
        signedAt,
        renewBy: canary.renewBy,
        moneroBlockHeight: canary.moneroBlockHeight,
        moneroBlockHash: canary.moneroBlockHash,
        ...(previousStatementHash === undefined
          ? {}
          : { previousStatementHash }),
      }),
      pair.privateKey,
      new Date(signedAt)
    )
    writeFileSync(archivePath(dir, isoDate), statement)
    statements.set(isoDate, statement)
    previousStatementHash = sha256Hex(statement)
  }

  const head = await clearsigned(
    buildCanaryPlaintext({
      name: canary.name,
      email: canary.email,
      signedAt: canary.signedAt,
      renewBy: canary.renewBy,
      moneroBlockHeight: canary.moneroBlockHeight,
      moneroBlockHash: canary.moneroBlockHash,
      ...(previousStatementHash === undefined ? {} : { previousStatementHash }),
    }),
    pair.privateKey,
    new Date(canary.signedAt)
  )
  writeFileSync(join(dir, "public/canary.asc"), head)
  const fingerprint = pair.publicKey.getFingerprint().toUpperCase()
  writeFileSync(
    join(dir, "public/.well-known/security.txt"),
    await clearsigned(
      signedSecurityTxt({ mailFingerprint: fingerprint.toLowerCase() }),
      pair.privateKey
    )
  )
  writeFileSync(
    join(dir, "fixture-canary.ts"),
    [
      `import { canary } from ${JSON.stringify(join(root, "lib/canary/canary.ts"))}`,
      `Object.assign(canary, ${JSON.stringify({ fingerprint, previousStatementHash })})`,
    ].join("\n")
  )
  return statements
}

function statementOf(chain: SignedChain, isoDate: string): string {
  const statement = chain.get(isoDate)
  if (statement === undefined) {
    throw new Error(`fixture has no statement for ${isoDate}`)
  }

  return statement
}

describe("prior fingerprints", () => {
  it("never repeats the current fingerprint", () => {
    expect(canary.priorFingerprints).not.toContain(canary.fingerprint)
  })

  it("lists only uppercase hex fingerprints", () => {
    for (const fingerprint of canary.priorFingerprints) {
      expect(fingerprint).toMatch(/^[0-9A-F]{40}$/)
    }
  })

  it("lists each fingerprint once", () => {
    expect(new Set(canary.priorFingerprints).size).toBe(
      canary.priorFingerprints.length
    )
  })
})

async function headStatementWith(
  dir: string,
  mutate: (text: string) => string
): Promise<void> {
  const pair = await generateKey({
    type: "ecc",
    curve: "ed25519Legacy",
    userIDs: [{ name: canary.name, email: canary.email }],
    format: "object",
    date: new Date("2026-01-01T00:00:00Z"),
  })
  writeFileSync(join(dir, "public/fiona.asc"), await keyArmor(pair.publicKey))
  const text = mutate(
    buildCanaryPlaintext({
      name: canary.name,
      email: canary.email,
      signedAt: canary.signedAt,
      renewBy: canary.renewBy,
      moneroBlockHeight: canary.moneroBlockHeight,
      moneroBlockHash: canary.moneroBlockHash,
      ...(canary.previousStatementHash === undefined
        ? {}
        : { previousStatementHash: canary.previousStatementHash }),
    })
  )
  writeFileSync(
    join(dir, "public/canary.asc"),
    await clearsigned(text, pair.privateKey, new Date(canary.signedAt))
  )
  const fingerprint = pair.publicKey.getFingerprint().toUpperCase()
  writeFileSync(
    join(dir, "fixture-canary.ts"),
    [
      `import { canary } from ${JSON.stringify(join(root, "lib/canary/canary.ts"))}`,
      `Object.assign(canary, ${JSON.stringify({ fingerprint })})`,
    ].join("\n")
  )
}

describe("verify-asc", () => {
  it(
    "fails on a file in public/canary that is neither a statement nor a key archive",
    async () => {
      const dir = withPublishedHistory(fixtureRoot())
      writeFileSync(join(dir, "public/canary/notes.txt"), "stray\n")

      const result = await runVerify(dir)

      expect(result.exitCode).not.toBe(0)
      expect(result.stderr).toContain(
        "public/canary/notes.txt is neither a dated statement nor its key archive"
      )
    },
    timeout
  )

  it(
    "fails on a key archive in public/canary with no statement beside it",
    async () => {
      const dir = withPublishedHistory(fixtureRoot())
      writeFileSync(
        join(dir, "public/canary", archiveKeyName("2020-01-01")),
        canary.publicKey
      )

      const result = await runVerify(dir)

      expect(result.exitCode).not.toBe(0)
      expect(result.stderr).toContain(
        "public/canary/2020-01-01.key.asc has no statement 2020-01-01.asc beside it"
      )
    },
    timeout
  )

  it(
    "rejects a statement naming a second as-of time",
    async () => {
      const dir = fixtureRoot()
      await headStatementWith(dir, (text) =>
        text.replace(
          "proof of date:",
          "as of 1 january 2030 00:00 utc:\n\nproof of date:"
        )
      )

      const result = await runVerify(dir)

      expect(result.exitCode).not.toBe(0)
      expect(result.stderr).toContain(
        'public/canary.asc carries 2 "as of" lines, expected exactly one'
      )
    },
    timeout
  )

  it(
    "rejects a statement naming a second renew-by date",
    async () => {
      const dir = fixtureRoot()
      await headStatementWith(dir, (text) =>
        text.replace(
          "proof of date:",
          "if this page is not renewed with a freshly signed statement by 1 january 2030, nothing changes.\n\nproof of date:"
        )
      )

      const result = await runVerify(dir)

      expect(result.exitCode).not.toBe(0)
      expect(result.stderr).toContain(
        "public/canary.asc: Statement names a renew-by date 2 times, expected exactly once"
      )
    },
    timeout
  )

  it(
    "rejects a statement whose renew-by date is not canary.renewBy",
    async () => {
      const dir = fixtureRoot()
      await headStatementWith(dir, (text) =>
        text.replace(
          `by ${formatLongDate(canary.renewBy)},`,
          "by 1 january 2030,"
        )
      )

      const result = await runVerify(dir)

      expect(result.exitCode).not.toBe(0)
      expect(result.stderr).toContain(
        `public/canary.asc commits to renewal by 2030-01-01, but lib/canary/canary.ts declares renewBy ${canary.renewBy}`
      )
    },
    timeout
  )

  it(
    "rejects a statement whose verified signature time differs from signedAt",
    async () => {
      const dir = fixtureRoot()
      const mismatched = await statementWithMismatchedSignatureTime()
      writeFileSync(join(dir, "public/canary.asc"), mismatched.statement)
      writeFileSync(join(dir, "public/fiona.asc"), mismatched.key)

      const result = await runVerify(dir)

      expect(result.exitCode).not.toBe(0)
      expect(result.stderr).toContain("signature creation time")
      expect(result.stderr).toContain("does not equal canary.signedAt")
    },
    timeout
  )

  it(
    "verifies the published files",
    async () => {
      const result = await runVerify(root)

      expect(result.stderr).toBe("")
      expect(result.exitCode).toBe(0)
      expect(result.stdout).toBe("")
    },
    timeout
  )

  it(
    "verifies an archive that falls back to the published key",
    async () => {
      const dir = withPublishedHistory(fixtureRoot())
      archive(dir, canary.signedStatement)

      const result = await runVerify(dir)

      expect(result.stderr.trim().split("\n")).toEqual(
        chainFailures(result.stderr)
      )
      expect(chainFailures(result.stderr)).toHaveLength(1)
    },
    timeout
  )

  it(
    "verifies an archive stored beside the current canary key",
    async () => {
      const dir = withPublishedHistory(fixtureRoot())
      archive(dir, canary.signedStatement, canary.publicKey)

      const result = await runVerify(dir)

      expect(result.stderr.trim().split("\n")).toEqual(
        chainFailures(result.stderr)
      )
      expect(chainFailures(result.stderr)).toHaveLength(1)
    },
    timeout
  )

  it(
    "reports the head chaining past an archive that is not its predecessor",
    async () => {
      const dir = withPublishedHistory(fixtureRoot())
      archive(dir, canary.signedStatement)

      const result = await runVerify(dir)

      expect(result.exitCode).not.toBe(0)
      const archived = createHash("sha256")
        .update(canary.signedStatement)
        .digest("hex")
      expect(chainFailures(result.stderr)).toEqual([
        canary.previousStatementHash === undefined
          ? `public/canary.asc carries no "previous statement: sha256:<64 hex>" line, but /canary/${signedOn}.asc is published as an earlier statement: the published chain cannot be walked through it`
          : `public/canary.asc chains to sha256:${canary.previousStatementHash}, but /canary/${signedOn}.asc hashes to sha256:${archived}: published history is missing, altered, or out of order`,
      ])
    },
    timeout
  )

  it(
    "rejects an archive that attests to itself under an unanchored key",
    async () => {
      const dir = fixtureRoot()
      const foreign = await foreignStatement()
      archive(dir, foreign.statement, foreign.key)

      const result = await runVerify(dir)

      expect(result.exitCode).not.toBe(0)
      expect(result.stderr).toContain(`/canary/${signedOn}.asc`)
      expect(result.stderr).toContain(foreign.fingerprint)
    },
    timeout
  )

  it(
    "reports every later check when the key armor does not parse",
    async () => {
      const dir = fixtureRoot()
      const keyPath = join(dir, "public/fiona.asc")
      writeFileSync(keyPath, `${readFileSync(keyPath, "utf8")}junk\n`)
      archive(dir, canary.signedStatement)

      const result = await runVerify(dir)

      expect(result.exitCode).not.toBe(0)
      expect(result.stderr).toContain(
        "public/fiona.asc is not readable as one armored key block"
      )
      expect(result.stderr).toContain("public/canary.asc")
      expect(result.stderr).toContain("public/.well-known/security.txt")
      expect(result.stderr).toContain(`/canary/${signedOn}.asc`)
    },
    timeout
  )

  it(
    "rejects an unanchored archive key before reading the signature",
    async () => {
      const dir = fixtureRoot()
      const foreign = await foreignStatement()
      archive(dir, canary.signedStatement, foreign.key)

      const result = await runVerify(dir)

      expect(result.exitCode).not.toBe(0)
      expect(result.stderr).toContain(foreign.fingerprint)
      expect(result.stderr).not.toContain("Could not find signing key")
    },
    timeout
  )
})

describe("verify-asc canonical armor", () => {
  const signatureBegin = "-----BEGIN PGP SIGNATURE-----"
  const archivedOn = "2026-09-30"

  function lineOf(text: string, line: string): number {
    return text.split("\n").indexOf(line) + 1
  }

  type Mutation = readonly [
    name: string,
    file: string,
    mutate: (text: string) => string,
    line: (text: string) => number,
  ]

  const unsignedHeader: Mutation = [
    "an armor header the signature does not cover",
    "public/canary.asc",
    (text) =>
      text.replace(
        `${signatureBegin}\n`,
        `${signatureBegin}\nComment: this canary is void\n`
      ),
    (text) => lineOf(text, signatureBegin) + 1,
  ]
  const needlessEscape: Mutation = [
    "a dash escape on a line that needs none",
    "public/canary.asc",
    (text) =>
      text.replace("5. i am not under duress.", "- 5. i am not under duress."),
    (text) => lineOf(text, "5. i am not under duress."),
  ]
  const trailingWhitespace: Mutation = [
    "trailing whitespace, which the signature ignores",
    "public/canary.asc",
    (text) =>
      text.replace("this is a pgp key canary.", "this is a pgp key canary.  "),
    (text) => lineOf(text, "this is a pgp key canary."),
  ]
  const crlf: Mutation = [
    "CRLF line endings",
    "public/canary.asc",
    (text) => text.replaceAll("\n", "\r\n"),
    () => 1,
  ]
  const keyComment: Mutation = [
    "a comment header in the published key",
    "public/fiona.asc",
    (text) => text.replace("\n\n", "\nComment: the key was seized\n\n"),
    () => 2,
  ]
  const securityTxtWhitespace: Mutation = [
    "trailing whitespace in security.txt",
    "public/.well-known/security.txt",
    (text) =>
      text.replace(
        `Contact: mailto:${canary.email}\n`,
        `Contact: mailto:${canary.email} \n`
      ),
    (text) => lineOf(text, `Contact: mailto:${canary.email}`),
  ]

  const manifestHeader: Mutation = [
    "an armor header in the post manifest",
    "public/posts.asc",
    (text) =>
      text.replace(
        `${signatureBegin}\n`,
        `${signatureBegin}\nComment: a post was withdrawn\n`
      ),
    (text) => lineOf(text, signatureBegin) + 1,
  ]

  it.each([
    unsignedHeader,
    needlessEscape,
    trailingWhitespace,
    crlf,
    keyComment,
    securityTxtWhitespace,
    manifestHeader,
  ])(
    "rejects %s in %s, which still verifies",
    async (_name, file, mutate, line) => {
      const dir = withPublishedHistory(fixtureRoot())
      const path = join(dir, file)
      const original = readFileSync(path, "utf8")
      const mutated = mutate(original)
      expect(mutated).not.toBe(original)
      writeFileSync(path, mutated)

      const result = await runVerify(dir)

      expect(result.exitCode).not.toBe(0)
      expect(result.stderr.trim().split("\n")).toEqual([
        armorFailure(file, line(original)),
      ])
    },
    timeout
  )

  it(
    "rejects an archived statement or key outside its canonical armor",
    async () => {
      const dir = withPublishedHistory(fixtureRoot())
      const statementPath = join(dir, "public/canary", `${archivedOn}.asc`)
      const keyPath = join(dir, "public/canary", archiveKeyName(archivedOn))
      writeFileSync(
        statementPath,
        readFileSync(statementPath, "utf8").replace(
          "1. i have sole control",
          "- 1. i have sole control"
        )
      )
      writeFileSync(
        keyPath,
        readFileSync(keyPath, "utf8").replace("\n\n", "\nComment: seized\n\n")
      )

      const result = await runVerify(dir)

      expect(result.exitCode).not.toBe(0)
      const lines = result.stderr.trim().split("\n")
      expect(lines).toContainEqual(armorFailure(`/canary/${archivedOn}.asc`))
      expect(lines).toContainEqual(
        armorFailure(`/canary/${archiveKeyName(archivedOn)}`, 2)
      )
    },
    timeout
  )
})

describe("verify-asc canonical origin", () => {
  type CanonicalCase = readonly [
    name: string,
    fields: SignedFields,
    expected: readonly string[],
  ]

  const elsewhereCanonical = `https://elsewhere.example${wellKnownHref}`
  const startsWithCanonical = `${canary.siteOrigin}.elsewhere.example${wellKnownHref}`
  const blobCanonical = `blob:${canary.siteOrigin}${wellKnownHref}`
  const httpCanonical = `http://fiona.sm${wellKnownHref}`
  const matchingCanonical = `${canary.siteOrigin}${wellKnownHref}`

  const cases: readonly CanonicalCase[] = [
    [
      "rejects a signed Canonical whose origin is not canary.siteOrigin",
      { canonical: [`Canonical: ${elsewhereCanonical}`] },
      [
        `public/.well-known/security.txt signs "Canonical: ${elsewhereCanonical}", whose origin is "https://elsewhere.example", but lib/canary/canary.ts declares siteOrigin "${canary.siteOrigin}": the signed statement and the constant disagree about this site's canonical origin, and one of them is wrong`,
      ],
    ],
    [
      "rejects a host that merely starts with canary.siteOrigin",
      { canonical: [`Canonical: ${startsWithCanonical}`] },
      [
        `public/.well-known/security.txt signs "Canonical: ${startsWithCanonical}", whose origin is "${canary.siteOrigin}.elsewhere.example", but lib/canary/canary.ts declares siteOrigin "${canary.siteOrigin}": the signed statement and the constant disagree about this site's canonical origin, and one of them is wrong`,
      ],
    ],
    [
      "rejects a signed Canonical whose https origin sits behind another scheme",
      { canonical: [`Canonical: ${blobCanonical}`] },
      [
        `public/.well-known/security.txt signs "Canonical: ${blobCanonical}", which is not an https URL with an origin this can read, so nothing confirms canary.siteOrigin`,
      ],
    ],
    [
      "rejects a signed Canonical served over plain http",
      { canonical: [`Canonical: ${httpCanonical}`] },
      [
        `public/.well-known/security.txt signs "Canonical: ${httpCanonical}", which is not an https URL with an origin this can read, so nothing confirms canary.siteOrigin`,
      ],
    ],
    [
      "rejects a security.txt that signs no Canonical line at all",
      { canonical: [] },
      [
        `public/.well-known/security.txt carries 0 "Canonical: <url>" lines, expected exactly one: the signed canonical origin cannot be read, so nothing confirms canary.siteOrigin`,
      ],
    ],
    [
      "refuses to pick between two signed Canonical lines",
      {
        canonical: [
          `Canonical: ${matchingCanonical}`,
          `Canonical: ${elsewhereCanonical}`,
        ],
      },
      [
        `public/.well-known/security.txt carries 2 "Canonical: <url>" lines, expected exactly one: the signed canonical origin cannot be read, so nothing confirms canary.siteOrigin`,
      ],
    ],
    [
      "accepts a signed Canonical whose origin is canary.siteOrigin",
      { canonical: [`Canonical: ${matchingCanonical}`] },
      [],
    ],
  ]

  it.each(cases)(
    "%s",
    async (_name, fields, expected) => {
      const dir = fixtureRoot()
      await securityTxtDeclaring(dir, fields)

      const result = await runVerify(dir)

      if (expected.length > 0) {
        expect(result.exitCode).not.toBe(0)
      }
      expect(canonicalFailures(result.stderr)).toEqual(expected)
    },
    timeout
  )
})

describe("verify-asc public key location", () => {
  type PublicKeyCase = readonly [
    name: string,
    fields: SignedFields,
    expected: readonly string[],
  ]

  const otherPathEncryption = `${canary.siteOrigin}/keys/elsewhere.asc`
  const queryEncryption = `${canary.siteOrigin}${canary.publicKeyHref}?key=other`
  const fragmentEncryption = `${canary.siteOrigin}${canary.publicKeyHref}#other`
  const otherOriginEncryption = `https://elsewhere.example${canary.publicKeyHref}`
  const startsWithHost = `${canary.siteOrigin}.elsewhere.example`
  const startsWithEncryption = `${startsWithHost}${canary.publicKeyHref}`
  const bothWrongEncryption = "https://elsewhere.example/keys/elsewhere.asc"
  const blobEncryption = `blob:${canary.siteOrigin}${canary.publicKeyHref}`
  const httpEncryption = `http://fiona.sm${canary.publicKeyHref}`
  const unreadableEncryption = "https://fiona.sm:notaport/fiona.asc"
  const matchingEncryption = `${canary.siteOrigin}${canary.publicKeyHref}`
  const unreadableLinesMessage = `public/.well-known/security.txt carries 0 "Encryption: https://<url>" lines, expected exactly one: the signed public key location cannot be read, so nothing confirms canary.publicKeyHref`

  const cases: readonly PublicKeyCase[] = [
    [
      "rejects a signed key path that is not canary.publicKeyHref",
      { encryption: [`Encryption: ${otherPathEncryption}`] },
      [
        `public/.well-known/security.txt signs "Encryption: ${otherPathEncryption}", whose path is "/keys/elsewhere.asc", but lib/canary/canary.ts declares publicKeyHref "${canary.publicKeyHref}": the signed statement and the constant disagree about where this site's public key is served, and one of them is wrong`,
      ],
    ],
    [
      "rejects a signed key path carrying a query the constant does not",
      { encryption: [`Encryption: ${queryEncryption}`] },
      [
        `public/.well-known/security.txt signs "Encryption: ${queryEncryption}", whose path is "${canary.publicKeyHref}?key=other", but lib/canary/canary.ts declares publicKeyHref "${canary.publicKeyHref}": the signed statement and the constant disagree about where this site's public key is served, and one of them is wrong`,
      ],
    ],
    [
      "rejects a signed key path carrying a fragment the constant does not",
      { encryption: [`Encryption: ${fragmentEncryption}`] },
      [
        `public/.well-known/security.txt signs "Encryption: ${fragmentEncryption}", whose path is "${canary.publicKeyHref}#other", but lib/canary/canary.ts declares publicKeyHref "${canary.publicKeyHref}": the signed statement and the constant disagree about where this site's public key is served, and one of them is wrong`,
      ],
    ],
    [
      "rejects a signed key served from another origin",
      { encryption: [`Encryption: ${otherOriginEncryption}`] },
      [
        `public/.well-known/security.txt signs "Encryption: ${otherOriginEncryption}", whose origin is "https://elsewhere.example", but lib/canary/canary.ts declares siteOrigin "${canary.siteOrigin}": the signed statement and the constant disagree about the site serving this key, and one of them is wrong`,
      ],
    ],
    [
      "rejects a key host that merely starts with canary.siteOrigin",
      { encryption: [`Encryption: ${startsWithEncryption}`] },
      [
        `public/.well-known/security.txt signs "Encryption: ${startsWithEncryption}", whose origin is "${startsWithHost}", but lib/canary/canary.ts declares siteOrigin "${canary.siteOrigin}": the signed statement and the constant disagree about the site serving this key, and one of them is wrong`,
      ],
    ],
    [
      "reports both halves when origin and path are wrong together",
      { encryption: [`Encryption: ${bothWrongEncryption}`] },
      [
        `public/.well-known/security.txt signs "Encryption: ${bothWrongEncryption}", whose origin is "https://elsewhere.example", but lib/canary/canary.ts declares siteOrigin "${canary.siteOrigin}": the signed statement and the constant disagree about the site serving this key, and one of them is wrong`,
        `public/.well-known/security.txt signs "Encryption: ${bothWrongEncryption}", whose path is "/keys/elsewhere.asc", but lib/canary/canary.ts declares publicKeyHref "${canary.publicKeyHref}": the signed statement and the constant disagree about where this site's public key is served, and one of them is wrong`,
      ],
    ],
    [
      "rejects a key location whose https origin sits behind another scheme",
      { encryption: [`Encryption: ${blobEncryption}`] },
      [unreadableLinesMessage],
    ],
    [
      "rejects a key location served over plain http",
      { encryption: [`Encryption: ${httpEncryption}`] },
      [unreadableLinesMessage],
    ],
    [
      "rejects an https key location that is not a URL this can read",
      { encryption: [`Encryption: ${unreadableEncryption}`] },
      [
        `public/.well-known/security.txt signs "Encryption: ${unreadableEncryption}", which is not an https URL this can read, so nothing confirms canary.publicKeyHref`,
      ],
    ],
    [
      "rejects a security.txt that signs no https Encryption line at all",
      { encryption: [] },
      [unreadableLinesMessage],
    ],
    [
      "refuses to pick between two signed https Encryption lines",
      {
        encryption: [
          `Encryption: ${matchingEncryption}`,
          `Encryption: ${otherOriginEncryption}`,
        ],
      },
      [
        `public/.well-known/security.txt carries 2 "Encryption: https://<url>" lines, expected exactly one: the signed public key location cannot be read, so nothing confirms canary.publicKeyHref`,
      ],
    ],
    ["accepts the key location the published file signs", {}, []],
  ]

  it.each(cases)(
    "%s",
    async (_name, fields, expected) => {
      const dir = fixtureRoot()
      await securityTxtDeclaring(dir, fields)

      const result = await runVerify(dir)

      if (expected.length > 0) {
        expect(result.exitCode).not.toBe(0)
      }
      expect(publicKeyFailures(result.stderr)).toEqual(expected)
    },
    timeout
  )
})

describe("verify-asc correspondence under a version 2 policy", () => {
  it(
    "uses the pinned mail certificate and rejects substitution of the site signer",
    async () => {
      const dir = fixtureRoot()
      const { policy, sha256 } = loadAnchor()
      const fingerprint = "b".repeat(40)
      const certificateSha256 = "d".repeat(64)
      const certificate = `/crypto/keys/${fingerprint}/${certificateSha256}.asc`
      const candidate = serializePolicy({
        ...policy,
        version: 2,
        epoch: policy.epoch + 1,
        predecessor: { epoch: policy.epoch, sha256 },
        correspondence: {
          fingerprint,
          encryptionKey: "c".repeat(40),
          algorithm: 18,
          certificate,
          certificateSha256,
        },
        identities: policy.identities.map((identity) =>
          identity.role === "classical"
            ? {
                ...identity,
                algorithm: 19,
                classicalProfile: {
                  curve: "nist-p521",
                  keyVersion: 4,
                  signingKeys: ["e".repeat(40)],
                },
              }
            : identity
        ),
      })
      const anchor = join(dir, "lib/pqc/anchor")
      writeFileSync(join(anchor, `${policy.epoch + 1}.json`), candidate)
      writeFileSync(
        join(anchor, "pin.json"),
        JSON.stringify({
          epoch: policy.epoch + 1,
          sha256: sha256Hex(candidate),
        })
      )

      await securityTxtDeclaring(dir, {
        mailFingerprint: fingerprint,
        encryption: [`Encryption: ${canary.siteOrigin}${certificate}`],
      })
      const accepted = await runVerify(dir)
      expect(accepted.stderr).toContain("canary.fingerprint")
      expect(accepted.stderr).not.toContain("public/.well-known/security.txt")
      await securityTxtDeclaring(dir, {})
      const rejected = await runVerify(dir)
      expect(rejected.exitCode).not.toBe(0)
      expect(rejected.stderr).toContain(
        `no Encryption field names openpgp4fpr:${fingerprint}`
      )
    },
    timeout
  )
})

describe("verify-asc chain", () => {
  const newest = "2026-07-26"
  const middle = "2026-06-26"
  const oldest = "2026-05-27"
  const dates = [oldest, middle, newest]

  it(
    "accepts an unbroken chain from the head down to a first statement with no previous line",
    async () => {
      const dir = fixtureRoot()
      await signedChain(dir, dates)

      const result = await runVerify(dir)

      expect(result.stderr).toBe("")
      expect(result.exitCode).toBe(0)
    },
    timeout
  )

  it(
    "reads the predecessor only from authenticated cleartext",
    async () => {
      const dir = fixtureRoot()
      await signedChain(dir, dates)
      const head = join(dir, "public/canary.asc")
      const original = readFileSync(head, "utf8")
      const marker = "-----BEGIN PGP SIGNATURE-----"
      writeFileSync(
        head,
        original.replace(
          marker,
          `${marker}\nprevious statement: sha256:${"f".repeat(64)}`
        )
      )
      const result = await runVerify(dir)
      expect(chainFailures(result.stderr)).toEqual([])
      expect(result.stderr.trim().split("\n")).toEqual([
        armorFailure("public/canary.asc"),
      ])
      expect(result.exitCode).not.toBe(0)
    },
    timeout
  )

  it(
    "rejects a head that declares a previous statement when none is published",
    async () => {
      const dir = fixtureRoot()
      const unpublished = sha256Hex("a statement that was never published")
      await signedChain(dir, [], unpublished)

      const result = await runVerify(dir)

      expect(result.exitCode).not.toBe(0)
      expect(chainFailures(result.stderr)).toEqual([
        `public/canary.asc chains to sha256:${unpublished}, but it is the oldest published statement and no earlier statement is published: an older statement has been removed`,
      ])
    },
    timeout
  )

  it(
    "rejects a chain with a deleted middle archive",
    async () => {
      const dir = fixtureRoot()
      const chain = await signedChain(dir, dates)
      unlinkSync(archivePath(dir, middle))

      const result = await runVerify(dir)

      expect(result.exitCode).not.toBe(0)
      expect(chainFailures(result.stderr)).toEqual([
        `/canary/${newest}.asc chains to sha256:${sha256Hex(statementOf(chain, middle))}, but /canary/${oldest}.asc hashes to sha256:${sha256Hex(statementOf(chain, oldest))}: published history is missing, altered, or out of order`,
      ])
    },
    timeout
  )

  it(
    "rejects a chain with a deleted oldest archive",
    async () => {
      const dir = fixtureRoot()
      const chain = await signedChain(dir, dates)
      unlinkSync(archivePath(dir, oldest))

      const result = await runVerify(dir)

      expect(result.exitCode).not.toBe(0)
      expect(chainFailures(result.stderr)).toEqual([
        `/canary/${middle}.asc chains to sha256:${sha256Hex(statementOf(chain, oldest))}, but it is the oldest published statement and no earlier statement is published: an older statement has been removed`,
      ])
    },
    timeout
  )

  it(
    "rejects a chain whose archives have been reordered",
    async () => {
      const dir = fixtureRoot()
      const chain = await signedChain(dir, dates)
      writeFileSync(archivePath(dir, middle), statementOf(chain, oldest))
      writeFileSync(archivePath(dir, oldest), statementOf(chain, middle))

      const result = await runVerify(dir)

      expect(result.exitCode).not.toBe(0)
      expect(chainFailures(result.stderr)).toEqual([
        `/canary/${newest}.asc chains to sha256:${sha256Hex(statementOf(chain, middle))}, but /canary/${middle}.asc hashes to sha256:${sha256Hex(statementOf(chain, oldest))}: published history is missing, altered, or out of order`,
        `/canary/${middle}.asc carries no "previous statement: sha256:<64 hex>" line, but /canary/${oldest}.asc is published as an earlier statement: the published chain cannot be walked through it`,
        `/canary/${oldest}.asc chains to sha256:${sha256Hex(statementOf(chain, oldest))}, but it is the oldest published statement and no earlier statement is published: an older statement has been removed`,
      ])
    },
    timeout
  )

  it(
    "rejects a chain whose archived statement body was altered",
    async () => {
      const dir = fixtureRoot()
      const chain = await signedChain(dir, dates)
      const tampered = statementOf(chain, oldest).replace(
        "i am not under duress.",
        "i am under duress."
      )
      expect(tampered).not.toBe(statementOf(chain, oldest))
      writeFileSync(archivePath(dir, oldest), tampered)

      const result = await runVerify(dir)

      expect(result.exitCode).not.toBe(0)
      expect(chainFailures(result.stderr)).toEqual([
        `/canary/${middle}.asc chains to sha256:${sha256Hex(statementOf(chain, oldest))}, but /canary/${oldest}.asc hashes to sha256:${sha256Hex(tampered)}: published history is missing, altered, or out of order`,
      ])
    },
    timeout
  )
})
