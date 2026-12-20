import { createHash } from "node:crypto"
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import {
  createCleartextMessage,
  createMessage,
  enums,
  generateKey,
  sign,
  type Message,
  type PrivateKey,
  type PublicKey,
} from "openpgp"
import { afterEach, describe, expect, it } from "vitest"

import {
  type AscCanary,
  ascFailures,
  canaryFailures,
  cvSignatureFailures,
} from "@/lib/canary/asc-gate"
import { canary } from "@/lib/canary/canary"
import { archiveKeyName } from "@/lib/canary/canary-history"
import { RENEWAL_WARNING_LEAD_DAYS } from "@/lib/canary/renewal-reminder"
import { addIsoDays, statementDate, statementDateTime } from "@/lib/iso-date"
import { canonicalArmor } from "@/lib/openpgp-armor"
import { anchorDir, loadAnchor } from "@/lib/pqc/anchor"
import { serializePolicy } from "@/lib/pqc/policy"
import { securityPolicyHref } from "@/lib/publish/security-policy"
import { buildSecurityTxt, securityTxtHref } from "@/lib/publish/security-txt"
import { buildCanaryPlaintext } from "@/lib/renew/canary-text"

const root = process.cwd()
const signedOn = canary.signedOn
const releaseOpenDay = addIsoDays(
  canary.renewBy,
  -(RENEWAL_WARNING_LEAD_DAYS + 1)
)
const securityTxtPath = "public/.well-known/security.txt"
const fixtures: string[] = []

afterEach(() => {
  for (const dir of fixtures.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

type Overrides = Partial<AscCanary>

function fixtureRoot(): string {
  const dir = mkdtempSync(join(tmpdir(), "asc-gate-"))
  fixtures.push(dir)
  mkdirSync(join(dir, "public/.well-known"), { recursive: true })
  for (const name of [
    "public/fiona.asc",
    "public/canary.asc",
    "public/posts.asc",
    securityTxtPath,
  ]) {
    cpSync(join(root, name), join(dir, name))
  }
  return dir
}

function withPublishedHistory(dir: string): string {
  cpSync(join(root, "public/canary"), join(dir, "public/canary"), {
    recursive: true,
  })
  return dir
}

function archive(dir: string, statement: string, key?: string): void {
  mkdirSync(join(dir, "public/canary"), { recursive: true })
  writeFileSync(join(dir, "public/canary", `${signedOn}.asc`), statement)
  if (key !== undefined) {
    writeFileSync(join(dir, "public/canary", archiveKeyName(signedOn)), key)
  }
}

function gate(
  dir: string,
  overrides: Overrides = {},
  anchor = anchorDir,
  today = releaseOpenDay
): Promise<string[]> {
  return canaryFailures({
    root: dir,
    canary: { ...canary, ...overrides },
    anchorDir: anchor,
    today,
  })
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

async function signer(date = new Date("2026-01-01T00:00:00Z")) {
  const pair = await generateKey({
    type: "ecc",
    curve: "ed25519Legacy",
    userIDs: [{ name: canary.name, email: canary.email }],
    format: "object",
    date,
  })
  return {
    ...pair,
    armored: await keyArmor(pair.publicKey),
    fingerprint: pair.publicKey.getFingerprint().toUpperCase(),
  }
}

async function foreignStatement() {
  const pair = await signer(new Date("1998-01-01T00:00:00Z"))
  const text = [
    `I am ${canary.userId}.`,
    "",
    "This is a PGP key canary.",
    "",
    `As of ${statementDate(signedOn)} 12:00 UTC:`,
    "",
    "1. I have sole control of the private key.",
    "",
  ].join("\n")
  return {
    statement: await clearsigned(text, pair.privateKey),
    key: pair.armored,
    fingerprint: pair.fingerprint,
  }
}

function expectedSecurityTxt(fingerprint: string): string {
  return buildSecurityTxt({
    email: canary.email,
    fingerprint,
    siteOrigin: canary.siteOrigin,
    publicKeyHref: canary.publicKeyHref,
    expires: canary.renewBy,
    policyUrl: `${canary.siteOrigin}${securityPolicyHref}`,
  })
}

async function securityTxtSigning(
  dir: string,
  fields: (fingerprint: string) => string
): Promise<{ readonly fingerprint: string }> {
  const pair = await signer()
  writeFileSync(join(dir, "public/fiona.asc"), pair.armored)
  writeFileSync(
    join(dir, securityTxtPath),
    await clearsigned(fields(pair.fingerprint), pair.privateKey)
  )
  return { fingerprint: pair.fingerprint }
}

const securityTxtFailures = (failures: readonly string[]) =>
  failures.filter((line) => line.startsWith(securityTxtPath))

function sha256Hex(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex")
}

const chainFailures = (failures: readonly string[]) =>
  failures.filter(
    (line) =>
      line.includes("chains to sha256:") ||
      line.includes('carries no "previous statement')
  )

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")

function armorFailure(source: string, line?: number): unknown {
  const escaped = escape(source)
  const at = line === undefined ? "" : ` at line ${String(line)} `
  return expect.stringMatching(
    new RegExp(`^${escaped} is not byte-identical to its canonical armor${at}`)
  )
}

function archivePath(dir: string, isoDate: string): string {
  return join(dir, "public/canary", `${isoDate}.asc`)
}

function statementText(previousStatementHash?: string): string {
  return buildCanaryPlaintext({
    name: canary.name,
    email: canary.email,
    signedAt: canary.signedAt,
    renewBy: canary.renewBy,
    moneroBlockHeight: canary.moneroBlockHeight,
    moneroBlockHash: canary.moneroBlockHash,
    ...(previousStatementHash === undefined ? {} : { previousStatementHash }),
  })
}

type SignedChain = {
  readonly statements: ReadonlyMap<string, string>
  readonly overrides: Overrides
}

async function signedChain(
  dir: string,
  signedOnDates: readonly string[],
  rootHash?: string
): Promise<SignedChain> {
  const pair = await signer()
  writeFileSync(join(dir, "public/fiona.asc"), pair.armored)
  mkdirSync(join(dir, "public/canary"), { recursive: true })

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

  writeFileSync(
    join(dir, "public/canary.asc"),
    await clearsigned(
      statementText(previousStatementHash),
      pair.privateKey,
      new Date(canary.signedAt)
    )
  )
  writeFileSync(
    join(dir, securityTxtPath),
    await clearsigned(expectedSecurityTxt(pair.fingerprint), pair.privateKey)
  )
  return {
    statements,
    overrides: { fingerprint: pair.fingerprint, previousStatementHash },
  }
}

function statementOf(chain: SignedChain, isoDate: string): string {
  const statement = chain.statements.get(isoDate)
  if (statement === undefined) {
    throw new Error(`fixture has no statement for ${isoDate}`)
  }
  return statement
}

async function headStatementWith(
  dir: string,
  mutate: (text: string) => string
): Promise<Overrides> {
  const pair = await signer()
  writeFileSync(join(dir, "public/fiona.asc"), pair.armored)
  writeFileSync(
    join(dir, "public/canary.asc"),
    await clearsigned(
      mutate(statementText(canary.previousStatementHash)),
      pair.privateKey,
      new Date(canary.signedAt)
    )
  )
  return { fingerprint: pair.fingerprint }
}

describe("canaryFailures", () => {
  it("passes the published files", async () => {
    expect(await gate(withPublishedHistory(fixtureRoot()))).toEqual([])
  })

  it("reports a missing statement", async () => {
    const dir = fixtureRoot()
    unlinkSync(join(dir, "public/canary.asc"))

    expect(await gate(dir)).toEqual([
      expect.stringMatching(/^public\/canary\.asc is not readable: .*ENOENT/),
    ])
  })

  it("fails on a file in public/canary that is neither a statement nor a key archive", async () => {
    const dir = withPublishedHistory(fixtureRoot())
    writeFileSync(join(dir, "public/canary/notes.txt"), "stray\n")

    expect(await gate(dir)).toEqual([
      "public/canary/notes.txt is neither a dated statement nor its key archive",
    ])
  })

  it("fails on a key archive in public/canary with no statement beside it", async () => {
    const dir = withPublishedHistory(fixtureRoot())
    writeFileSync(
      join(dir, "public/canary", archiveKeyName("2020-01-01")),
      canary.publicKey
    )

    expect(await gate(dir)).toContain(
      "public/canary/2020-01-01.key.asc has no statement 2020-01-01.asc beside it"
    )
  })

  it("reports an archive date that is not a calendar date", async () => {
    const dir = fixtureRoot()
    archive(dir, canary.signedStatement)
    writeFileSync(archivePath(dir, "2026-02-31"), canary.signedStatement)

    expect(await gate(dir)).toContainEqual(
      expect.stringMatching(
        /^public\/canary could not be read: Invalid archive date 2026-02-31/
      )
    )
  })

  it("reports public/canary twice when it is not a directory", async () => {
    const dir = fixtureRoot()
    writeFileSync(join(dir, "public/canary"), "")

    expect(
      (await gate(dir)).filter((line) =>
        line.startsWith("public/canary could not be read:")
      )
    ).toHaveLength(2)
  })

  it("reports an archive that is not a regular file", async () => {
    const dir = withPublishedHistory(fixtureRoot())
    mkdirSync(archivePath(dir, signedOn), { recursive: true })

    expect(await gate(dir)).toEqual([
      expect.stringMatching(
        new RegExp(`^/canary/${signedOn}\\.asc is not readable: .*EISDIR`)
      ),
      `public/canary/${signedOn}.asc is not a regular file`,
    ])
  })

  it("reports an archive that is not UTF-8", async () => {
    const dir = fixtureRoot()
    archive(dir, "")
    writeFileSync(archivePath(dir, signedOn), new Uint8Array([0xff]))

    expect(await gate(dir)).toContainEqual(
      expect.stringMatching(
        new RegExp(`^/canary/${signedOn}\\.asc is not readable:`)
      )
    )
  })

  it("reports an archived key that is not readable", async () => {
    const dir = fixtureRoot()
    archive(dir, canary.signedStatement)
    mkdirSync(join(dir, "public/canary", archiveKeyName(signedOn)))

    expect(await gate(dir)).toContainEqual(
      expect.stringMatching(
        new RegExp(`^/canary/${archiveKeyName(signedOn)} is not readable:`)
      )
    )
  })

  it("reports an archived key that is not one armored key block", async () => {
    const dir = fixtureRoot()
    archive(dir, canary.signedStatement, "not a key\n")

    expect(await gate(dir)).toContainEqual(
      expect.stringMatching(
        new RegExp(
          `^/canary/${archiveKeyName(signedOn)} is not readable as one armored key block:`
        )
      )
    )
  })

  it("rejects a statement naming a second as-of time", async () => {
    const dir = fixtureRoot()
    const overrides = await headStatementWith(dir, (text) =>
      text.replace(
        "proof of date:",
        "as of 1 january 2030 00:00 utc:\n\nproof of date:"
      )
    )

    expect(await gate(dir, overrides)).toContainEqual(
      expect.stringContaining(
        'public/canary.asc carries 2 "as of" lines, expected exactly one'
      )
    )
  })

  it("rejects a statement whose as-of time is not signedAt", async () => {
    const dir = fixtureRoot()
    const expected = `as of ${statementDateTime(canary.signedAt)}:`
    const overrides = await headStatementWith(dir, (text) =>
      text.replace(expected, "as of 1 january 2030 00:00 utc:")
    )

    expect(await gate(dir, overrides)).toContain(
      `public/canary.asc signs "as of 1 january 2030 00:00 utc:", expected "${expected}"`
    )
  })

  it("rejects a statement naming a second renew-by date", async () => {
    const dir = fixtureRoot()
    const overrides = await headStatementWith(dir, (text) =>
      text.replace(
        "proof of date:",
        "if this page is not renewed with a freshly signed statement by 1 january 2030, nothing changes.\n\nproof of date:"
      )
    )

    expect(await gate(dir, overrides)).toContain(
      "public/canary.asc: Statement names a renew-by date 2 times, expected exactly once"
    )
  })

  it("rejects a statement whose renew-by date is not canary.renewBy", async () => {
    const dir = fixtureRoot()
    const overrides = await headStatementWith(dir, (text) =>
      text.replace(`by ${statementDate(canary.renewBy)},`, "by 1 january 2030,")
    )

    expect(await gate(dir, overrides)).toContainEqual(
      expect.stringContaining(
        `public/canary.asc commits to renewal by 2030-01-01, but lib/canary/canary.ts declares renewBy ${canary.renewBy}`
      )
    )
  })

  it("rejects a statement carrying two previous-statement lines", async () => {
    const dir = fixtureRoot()
    const line = `previous statement: sha256:${"a".repeat(64)}`
    const overrides = await headStatementWith(
      dir,
      (text) =>
        `${text.replace(/^previous statement: .*\n/m, "")}${line}\n${line}\n`
    )

    expect(await gate(dir, overrides)).toContain(
      'public/canary.asc carries 2 "previous statement: sha256:<64 hex>" lines, expected at most one: the published chain cannot be walked through it'
    )
  })

  it("rejects a statement that does not prove its Monero block", async () => {
    const height = canary.moneroBlockHeight + 1

    expect(
      await gate(fixtureRoot(), { moneroBlockHeight: height })
    ).toContainEqual(
      expect.stringMatching(
        new RegExp(
          `^public/canary\\.asc does not assert: proof of date: monero block ${String(height)}\\n`
        )
      )
    )
  })

  it("rejects a statement whose verified signature time differs from signedAt", async () => {
    const dir = fixtureRoot()
    const signedAt = new Date("2024-01-02T03:04:05Z")
    const pair = await signer(signedAt)
    writeFileSync(join(dir, "public/fiona.asc"), pair.armored)
    writeFileSync(
      join(dir, "public/canary.asc"),
      await clearsigned(statementText(), pair.privateKey, signedAt)
    )

    expect(await gate(dir, { fingerprint: pair.fingerprint })).toContainEqual(
      `public/canary.asc signature creation time 2024-01-02T03:04:05Z does not equal canary.signedAt ${canary.signedAt}`
    )
  })

  it("rejects a statement signed by another key", async () => {
    const dir = fixtureRoot()
    writeFileSync(
      join(dir, "public/canary.asc"),
      (await foreignStatement()).statement
    )

    expect(await gate(dir)).toEqual([
      expect.stringMatching(/^public\/canary\.asc does not verify: /),
    ])
  })

  it.each<readonly [string, Overrides, string]>([
    [
      "fingerprint",
      { fingerprint: "0".repeat(40) },
      `public/fiona.asc is ${canary.fingerprint}, canary.fingerprint is ${"0".repeat(40)}`,
    ],
    [
      "algorithm",
      { algorithm: "rsa4096" },
      `public/fiona.asc is ${canary.algorithm}, canary.algorithm is rsa4096`,
    ],
    [
      "primary user id",
      { userId: "someone <someone@example.invalid>" },
      `public/fiona.asc certifies "${canary.userId}", expected "someone <someone@example.invalid>"`,
    ],
    [
      "identity line",
      { userId: "someone <someone@example.invalid>" },
      "public/canary.asc does not assert: i am someone <someone@example.invalid>.",
    ],
  ])(
    "rejects a published key or statement whose %s disagrees with the constant",
    async (_name, overrides, expected) => {
      expect(
        await gate(withPublishedHistory(fixtureRoot()), overrides)
      ).toContain(expected)
    }
  )

  it("verifies an archive that falls back to the published key", async () => {
    const dir = withPublishedHistory(fixtureRoot())
    archive(dir, canary.signedStatement)

    const failures = await gate(dir)

    expect(failures).toEqual(chainFailures(failures))
    expect(failures).toHaveLength(1)
  })

  it("verifies an archive stored beside the current canary key", async () => {
    const dir = withPublishedHistory(fixtureRoot())
    archive(dir, canary.signedStatement, canary.publicKey)

    const failures = await gate(dir)

    expect(failures).toEqual(chainFailures(failures))
    expect(failures).toHaveLength(1)
  })

  it("reports the head chaining past an archive that is not its predecessor", async () => {
    const dir = withPublishedHistory(fixtureRoot())
    archive(dir, canary.signedStatement)

    expect(chainFailures(await gate(dir))).toEqual([
      canary.previousStatementHash === undefined
        ? `public/canary.asc carries no "previous statement: sha256:<64 hex>" line, but /canary/${signedOn}.asc is published as an earlier statement: the published chain cannot be walked through it`
        : `public/canary.asc chains to sha256:${canary.previousStatementHash}, but /canary/${signedOn}.asc hashes to sha256:${sha256Hex(canary.signedStatement)}: published history is missing, altered, or out of order`,
    ])
  })

  it("rejects an archive dated other than its statement", async () => {
    const dir = fixtureRoot()
    mkdirSync(join(dir, "public/canary"))
    writeFileSync(archivePath(dir, "2020-01-01"), canary.signedStatement)

    expect(await gate(dir)).toContain(
      `/canary/2020-01-01.asc does not assert: as of ${statementDate("2020-01-01")}`
    )
  })

  it("rejects an archive that attests to itself under an unanchored key", async () => {
    const dir = fixtureRoot()
    const foreign = await foreignStatement()
    archive(dir, foreign.statement, foreign.key)

    expect(await gate(dir)).toContain(
      `/canary/${signedOn}.asc is keyed by ${foreign.fingerprint}, which is neither canary.fingerprint nor a listed prior fingerprint`
    )
  })

  it("rejects an archive its anchored key does not verify", async () => {
    const dir = fixtureRoot()
    archive(dir, (await foreignStatement()).statement, canary.publicKey)

    expect(await gate(dir)).toContainEqual(
      expect.stringMatching(
        new RegExp(`^/canary/${signedOn}\\.asc does not verify: `)
      )
    )
  })

  it("reports every later check when the key armor does not parse", async () => {
    const dir = fixtureRoot()
    const keyPath = join(dir, "public/fiona.asc")
    writeFileSync(keyPath, `${readFileSync(keyPath, "utf8")}junk\n`)
    archive(dir, canary.signedStatement)

    const failures = await gate(dir)
    const unreadable = "public/fiona.asc did not parse as one armored key block"

    expect(failures).toContainEqual(
      expect.stringMatching(
        /^public\/fiona\.asc is not readable as one armored key block: /
      )
    )
    expect(failures).toEqual(
      expect.arrayContaining([
        `public/fiona.asc fingerprint not checked: ${unreadable}`,
        `public/fiona.asc algorithm not checked: ${unreadable}`,
        `public/fiona.asc primary user id not checked: ${unreadable}`,
        `public/canary.asc not verified: ${unreadable}`,
        `${securityTxtPath} not verified: ${unreadable}`,
        `/canary/${signedOn}.asc not verified: ${unreadable}`,
      ])
    )
  })

  it("rejects an unanchored archive key before reading the signature", async () => {
    const dir = fixtureRoot()
    const foreign = await foreignStatement()
    archive(dir, canary.signedStatement, foreign.key)

    const failures = (await gate(dir)).join("\n")

    expect(failures).toContain(foreign.fingerprint)
    expect(failures).not.toContain("Could not find signing key")
  })

  it("refuses a release once the renew-by date is near", async () => {
    const renewBy = canary.renewBy
    const today = addIsoDays(renewBy, -RENEWAL_WARNING_LEAD_DAYS)

    expect(
      await gate(
        withPublishedHistory(fixtureRoot()),
        { renewBy },
        anchorDir,
        today
      )
    ).toEqual([
      `the canary must be renewed before release: ${String(RENEWAL_WARNING_LEAD_DAYS)} or fewer days (UTC dates) remain before its renew-by date ${renewBy}. Run \`bun run canary renew\` and re-sign it as docs/security/PQC_CEREMONY.md describes`,
    ])
  })

  it("admits a release the day before the renewal warning window opens", async () => {
    expect(
      await gate(
        withPublishedHistory(fixtureRoot()),
        {},
        anchorDir,
        addIsoDays(canary.renewBy, -(RENEWAL_WARNING_LEAD_DAYS + 1))
      )
    ).toEqual([])
  })
})

describe("canaryFailures canonical armor", () => {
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

  const mutations: readonly Mutation[] = [
    [
      "an armor header the signature does not cover",
      "public/canary.asc",
      (text) =>
        text.replace(
          `${signatureBegin}\n`,
          `${signatureBegin}\nComment: this canary is void\n`
        ),
      (text) => lineOf(text, signatureBegin) + 1,
    ],
    [
      "a dash escape on a line that needs none",
      "public/canary.asc",
      (text) =>
        text.replace(
          "5. i am not under duress.",
          "- 5. i am not under duress."
        ),
      (text) => lineOf(text, "5. i am not under duress."),
    ],
    [
      "trailing whitespace, which the signature ignores",
      "public/canary.asc",
      (text) =>
        text.replace(
          "this is a pgp key canary.",
          "this is a pgp key canary.  "
        ),
      (text) => lineOf(text, "this is a pgp key canary."),
    ],
    [
      "CRLF line endings",
      "public/canary.asc",
      (text) => text.replaceAll("\n", "\r\n"),
      () => 1,
    ],
    [
      "a comment header in the published key",
      "public/fiona.asc",
      (text) => text.replace("\n\n", "\nComment: the key was seized\n\n"),
      () => 2,
    ],
    [
      "trailing whitespace in security.txt",
      securityTxtPath,
      (text) =>
        text.replace(
          `Contact: mailto:${canary.email}\n`,
          `Contact: mailto:${canary.email} \n`
        ),
      (text) => lineOf(text, `Contact: mailto:${canary.email}`),
    ],
    [
      "an armor header in the post manifest",
      "public/posts.asc",
      (text) =>
        text.replace(
          `${signatureBegin}\n`,
          `${signatureBegin}\nComment: a post was withdrawn\n`
        ),
      (text) => lineOf(text, signatureBegin) + 1,
    ],
  ]

  it.each(mutations)(
    "rejects %s in %s, which still verifies",
    async (_name, file, mutate, line) => {
      const dir = withPublishedHistory(fixtureRoot())
      const path = join(dir, file)
      const original = readFileSync(path, "utf8")
      const mutated = mutate(original)
      expect(mutated).not.toBe(original)
      writeFileSync(path, mutated)

      expect(await gate(dir)).toEqual([armorFailure(file, line(original))])
    }
  )

  it("reports a post manifest that is not armor at all", async () => {
    const dir = withPublishedHistory(fixtureRoot())
    writeFileSync(join(dir, "public/posts.asc"), "not armor\n")

    expect(await gate(dir)).toEqual([
      expect.stringMatching(/^public\/posts\.asc armor is not readable: /),
    ])
  })

  it("rejects an archived statement or key outside its canonical armor", async () => {
    const dir = withPublishedHistory(fixtureRoot())
    const statementPath = archivePath(dir, archivedOn)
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

    const failures = await gate(dir)

    expect(failures).toContainEqual(armorFailure(`/canary/${archivedOn}.asc`))
    expect(failures).toContainEqual(
      armorFailure(`/canary/${archiveKeyName(archivedOn)}`, 2)
    )
  })
})

describe("canaryFailures security.txt", () => {
  const policyUrl = `${canary.siteOrigin}${securityPolicyHref}`
  const canonicalUrl = `${canary.siteOrigin}${securityTxtHref}`
  const keyUrl = `${canary.siteOrigin}${canary.publicKeyHref}`

  type Line = string | ((fingerprint: string) => string)

  type FieldMutation = readonly [
    name: string,
    mutate: (text: string) => string,
    found: Line,
    expected: Line,
  ]

  const mutations: readonly FieldMutation[] = [
    [
      "another Policy url",
      (text) =>
        text.replace(
          `Policy: ${policyUrl}`,
          "Policy: https://elsewhere.example/p"
        ),
      "Policy: https://elsewhere.example/p",
      `Policy: ${policyUrl}`,
    ],
    [
      "a Canonical origin other than siteOrigin",
      (text) =>
        text.replace(
          `Canonical: ${canonicalUrl}`,
          "Canonical: https://elsewhere.example/.well-known/security.txt"
        ),
      "Canonical: https://elsewhere.example/.well-known/security.txt",
      `Canonical: ${canonicalUrl}`,
    ],
    [
      "a Canonical over plain http",
      (text) =>
        text.replace(
          `Canonical: ${canonicalUrl}`,
          `Canonical: ${canonicalUrl.replace("https:", "http:")}`
        ),
      `Canonical: ${canonicalUrl.replace("https:", "http:")}`,
      `Canonical: ${canonicalUrl}`,
    ],
    [
      "a Canonical host that merely starts with siteOrigin",
      (text) =>
        text.replace(
          `Canonical: ${canonicalUrl}`,
          `Canonical: ${canary.siteOrigin}.elsewhere.example${securityTxtHref}`
        ),
      `Canonical: ${canary.siteOrigin}.elsewhere.example${securityTxtHref}`,
      `Canonical: ${canonicalUrl}`,
    ],
    [
      "a Canonical whose https origin sits behind another scheme",
      (text) =>
        text.replace(
          `Canonical: ${canonicalUrl}`,
          `Canonical: blob:${canonicalUrl}`
        ),
      `Canonical: blob:${canonicalUrl}`,
      `Canonical: ${canonicalUrl}`,
    ],
    [
      "a second Canonical line",
      (text) =>
        `${text}Canonical: https://elsewhere.example${securityTxtHref}\n`,
      `Canonical: https://elsewhere.example${securityTxtHref}`,
      "end of file",
    ],
    [
      "a key location other than publicKeyHref",
      (text) =>
        text.replace(
          `Encryption: ${keyUrl}`,
          `Encryption: ${keyUrl}?key=other`
        ),
      `Encryption: ${keyUrl}?key=other`,
      `Encryption: ${keyUrl}`,
    ],
    [
      "a key served from another origin",
      (text) =>
        text.replace(
          `Encryption: ${keyUrl}`,
          `Encryption: https://elsewhere.example${canary.publicKeyHref}`
        ),
      `Encryption: https://elsewhere.example${canary.publicKeyHref}`,
      `Encryption: ${keyUrl}`,
    ],
    [
      "a key location carrying a fragment",
      (text) =>
        text.replace(`Encryption: ${keyUrl}`, `Encryption: ${keyUrl}#other`),
      `Encryption: ${keyUrl}#other`,
      `Encryption: ${keyUrl}`,
    ],
    [
      "no https Encryption line",
      (text) => text.replace(`Encryption: ${keyUrl}\n`, ""),
      (fingerprint) => `Encryption: openpgp4fpr:${fingerprint.toLowerCase()}`,
      `Encryption: ${keyUrl}`,
    ],
    [
      "another openpgp4fpr fingerprint",
      (text) =>
        text.replace(
          /^Encryption: openpgp4fpr:\S+$/mu,
          () => `Encryption: openpgp4fpr:${"0".repeat(40)}`
        ),
      `Encryption: openpgp4fpr:${"0".repeat(40)}`,
      (fingerprint) => `Encryption: openpgp4fpr:${fingerprint.toLowerCase()}`,
    ],
    [
      "another Contact",
      (text) =>
        text.replace(
          `Contact: mailto:${canary.email}`,
          "Contact: mailto:else@example.invalid"
        ),
      "Contact: mailto:else@example.invalid",
      `Contact: mailto:${canary.email}`,
    ],
    [
      "an Expires other than renewBy",
      (text) =>
        text.replace(
          `Expires: ${canary.renewBy}T23:59:59.000Z`,
          "Expires: 2099-01-01T23:59:59.000Z"
        ),
      "Expires: 2099-01-01T23:59:59.000Z",
      `Expires: ${canary.renewBy}T23:59:59.000Z`,
    ],
    [
      "another Preferred-Languages",
      (text) =>
        text.replace("Preferred-Languages: en", "Preferred-Languages: de"),
      "Preferred-Languages: de",
      "Preferred-Languages: en",
    ],
    [
      "a field the builder does not emit",
      (text) => `${text}Hiring: ${canary.siteOrigin}/jobs\n`,
      `Hiring: ${canary.siteOrigin}/jobs`,
      "end of file",
    ],
    [
      "no Canonical field",
      (text) => text.replace(`Canonical: ${canonicalUrl}\n`, ""),
      "end of file",
      `Canonical: ${canonicalUrl}`,
    ],
  ]

  it("accepts exactly the fields buildSecurityTxt writes", async () => {
    const dir = fixtureRoot()
    const overrides = await securityTxtSigning(dir, expectedSecurityTxt)

    expect(securityTxtFailures(await gate(dir, overrides))).toEqual([])
  })

  it.each(mutations)("rejects %s", async (_name, mutate, found, expected) => {
    const dir = fixtureRoot()
    const overrides = await securityTxtSigning(dir, (fingerprint) => {
      const text = expectedSecurityTxt(fingerprint)
      const mutated = mutate(text)
      expect(mutated).not.toBe(text)
      return mutated
    })

    const quote = (line: Line) => {
      const text = typeof line === "string" ? line : line(overrides.fingerprint)
      return text === "end of file" ? text : JSON.stringify(text)
    }
    expect(securityTxtFailures(await gate(dir, overrides))).toEqual([
      expect.stringMatching(
        new RegExp(
          `^${escape(securityTxtPath)} signs ${escape(quote(found))} at line \\d+ of its fields, where lib/canary/canary\\.ts and the pinned policy give ${escape(quote(expected))}: `
        )
      ),
    ])
  })

  it("rejects a security.txt signed by another key", async () => {
    const dir = withPublishedHistory(fixtureRoot())
    const pair = await signer()
    writeFileSync(
      join(dir, securityTxtPath),
      await clearsigned(
        expectedSecurityTxt(canary.fingerprint),
        pair.privateKey
      )
    )

    expect(await gate(dir)).toEqual([
      expect.stringMatching(
        /^public\/\.well-known\/security\.txt does not verify: /
      ),
    ])
  })

  it("uses the pinned mail certificate under a version 2 policy and rejects substitution of the site signer", async () => {
    const dir = fixtureRoot()
    const anchor = join(dir, "lib/pqc/anchor")
    cpSync(anchorDir, anchor, { recursive: true })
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
    writeFileSync(join(anchor, `${String(policy.epoch + 1)}.json`), candidate)
    writeFileSync(
      join(anchor, "pin.json"),
      JSON.stringify({ epoch: policy.epoch + 1, sha256: sha256Hex(candidate) })
    )

    const accepted = await securityTxtSigning(dir, () =>
      buildSecurityTxt({
        email: canary.email,
        fingerprint,
        siteOrigin: canary.siteOrigin,
        publicKeyHref: certificate,
        expires: canary.renewBy,
        policyUrl,
      })
    )
    expect(securityTxtFailures(await gate(dir, accepted, anchor))).toEqual([])

    const substituted = await securityTxtSigning(dir, expectedSecurityTxt)
    expect(securityTxtFailures(await gate(dir, substituted, anchor))).toEqual([
      `${securityTxtPath}: no Encryption field names openpgp4fpr:${fingerprint}`,
      expect.stringContaining(
        `${securityTxtPath} signs "Encryption: ${keyUrl}" at line 3 of its fields`
      ),
    ])
  })
})

describe("canaryFailures chain", () => {
  const newest = "2026-07-26"
  const middle = "2026-06-26"
  const oldest = "2026-05-27"
  const dates = [oldest, middle, newest]

  it("accepts an unbroken chain from the head down to a first statement with no previous line", async () => {
    const dir = fixtureRoot()
    const { overrides } = await signedChain(dir, dates)

    expect(await gate(dir, overrides)).toEqual([])
  })

  it("reads the predecessor only from authenticated cleartext", async () => {
    const dir = fixtureRoot()
    const { overrides } = await signedChain(dir, dates)
    const head = join(dir, "public/canary.asc")
    const marker = "-----BEGIN PGP SIGNATURE-----"
    writeFileSync(
      head,
      readFileSync(head, "utf8").replace(
        marker,
        `${marker}\nprevious statement: sha256:${"f".repeat(64)}`
      )
    )

    expect(await gate(dir, overrides)).toEqual([
      armorFailure("public/canary.asc"),
    ])
  })

  it("rejects a head that declares a previous statement when none is published", async () => {
    const dir = fixtureRoot()
    const unpublished = sha256Hex("a statement that was never published")
    const { overrides } = await signedChain(dir, [], unpublished)

    expect(chainFailures(await gate(dir, overrides))).toEqual([
      `public/canary.asc chains to sha256:${unpublished}, but it is the oldest published statement and no earlier statement is published: an older statement has been removed`,
    ])
  })

  it("rejects a chain with a deleted middle archive", async () => {
    const dir = fixtureRoot()
    const chain = await signedChain(dir, dates)
    unlinkSync(archivePath(dir, middle))

    expect(chainFailures(await gate(dir, chain.overrides))).toEqual([
      `/canary/${newest}.asc chains to sha256:${sha256Hex(statementOf(chain, middle))}, but /canary/${oldest}.asc hashes to sha256:${sha256Hex(statementOf(chain, oldest))}: published history is missing, altered, or out of order`,
    ])
  })

  it("rejects a chain with a deleted oldest archive", async () => {
    const dir = fixtureRoot()
    const chain = await signedChain(dir, dates)
    unlinkSync(archivePath(dir, oldest))

    expect(chainFailures(await gate(dir, chain.overrides))).toEqual([
      `/canary/${middle}.asc chains to sha256:${sha256Hex(statementOf(chain, oldest))}, but it is the oldest published statement and no earlier statement is published: an older statement has been removed`,
    ])
  })

  it("rejects a chain whose archives have been reordered", async () => {
    const dir = fixtureRoot()
    const chain = await signedChain(dir, dates)
    writeFileSync(archivePath(dir, middle), statementOf(chain, oldest))
    writeFileSync(archivePath(dir, oldest), statementOf(chain, middle))

    expect(chainFailures(await gate(dir, chain.overrides))).toEqual([
      `/canary/${newest}.asc chains to sha256:${sha256Hex(statementOf(chain, middle))}, but /canary/${middle}.asc hashes to sha256:${sha256Hex(statementOf(chain, oldest))}: published history is missing, altered, or out of order`,
      `/canary/${middle}.asc carries no "previous statement: sha256:<64 hex>" line, but /canary/${oldest}.asc is published as an earlier statement: the published chain cannot be walked through it`,
      `/canary/${oldest}.asc chains to sha256:${sha256Hex(statementOf(chain, oldest))}, but it is the oldest published statement and no earlier statement is published: an older statement has been removed`,
    ])
  })

  it("rejects a chain whose archived statement body was altered", async () => {
    const dir = fixtureRoot()
    const chain = await signedChain(dir, dates)
    const tampered = statementOf(chain, oldest).replace(
      "i am not under duress.",
      "i am under duress."
    )
    expect(tampered).not.toBe(statementOf(chain, oldest))
    writeFileSync(archivePath(dir, oldest), tampered)

    expect(chainFailures(await gate(dir, chain.overrides))).toEqual([
      `/canary/${middle}.asc chains to sha256:${sha256Hex(statementOf(chain, oldest))}, but /canary/${oldest}.asc hashes to sha256:${sha256Hex(tampered)}: published history is missing, altered, or out of order`,
    ])
  })
})

describe("cvSignatureFailures", () => {
  const source = "public/cv.pdf.asc"
  const pdf = Buffer.from(
    "%PDF-1.7\r\n%\xe2\xe3\xcf\xd3\r\nfixture\r\n",
    "latin1"
  )

  async function detached(
    signingKeys: PrivateKey,
    message: Message<Uint8Array> | Message<string>,
    preferredHashAlgorithm = enums.hash.sha512
  ): Promise<string> {
    const signature: unknown = await sign({
      message,
      signingKeys,
      detached: true,
      config: { preferredHashAlgorithm },
    })
    if (typeof signature !== "string")
      throw new Error("OpenPGP.js returned a non-armored detached signature")
    return canonicalArmor(signature)
  }

  async function signedCv(): Promise<{
    readonly dir: string
    readonly privateKey: PrivateKey
  }> {
    const dir = mkdtempSync(join(tmpdir(), "cv-signature-"))
    fixtures.push(dir)
    mkdirSync(join(dir, "public"))
    const pair = await signer()
    writeFileSync(join(dir, "public/fiona.asc"), pair.armored)
    writeFileSync(join(dir, "public/cv.pdf"), pdf)
    writeFileSync(
      join(dir, source),
      await detached(pair.privateKey, await createMessage({ binary: pdf }))
    )
    return { dir, privateKey: pair.privateKey }
  }

  const notVerified: unknown = expect.stringMatching(
    /^public\/cv\.pdf\.asc is not a detached signature over public\/cv\.pdf by public\/fiona\.asc; the owner signs each CV build with `bun run cv sign`: /
  )

  it("accepts a SHA-512 binary signature over the exact bytes by the published key", async () => {
    const { dir } = await signedCv()

    expect(await cvSignatureFailures(dir)).toEqual([])
  })

  it("reports a missing signature", async () => {
    const { dir } = await signedCv()
    unlinkSync(join(dir, source))

    expect(await cvSignatureFailures(dir)).toEqual([
      "public/cv.pdf.asc is missing: the owner signs each CV build with `bun run cv sign`",
    ])
  })

  it("rejects an armor header the signature does not cover", async () => {
    const { dir } = await signedCv()
    const path = join(dir, source)
    writeFileSync(
      path,
      readFileSync(path, "utf8").replace(
        "-----BEGIN PGP SIGNATURE-----\n",
        "-----BEGIN PGP SIGNATURE-----\nComment: withdrawn\n"
      )
    )

    expect(await cvSignatureFailures(dir)).toEqual([armorFailure(source, 2)])
  })

  it("checks the copy in another site directory, naming its paths", async () => {
    const { dir } = await signedCv()
    cpSync(join(dir, "public"), join(dir, "out"), { recursive: true })
    writeFileSync(join(dir, "out/cv.pdf"), Buffer.concat([pdf, pdf]))

    expect(await cvSignatureFailures(dir)).toEqual([])
    expect(await cvSignatureFailures(dir, { site: "out" })).toEqual([
      expect.stringMatching(
        /^out\/cv\.pdf\.asc is not a detached signature over out\/cv\.pdf by out\/fiona\.asc; /
      ),
    ])
  })

  it("rejects a signature over other bytes", async () => {
    const { dir } = await signedCv()
    writeFileSync(join(dir, "public/cv.pdf"), Buffer.concat([pdf, pdf]))

    expect(await cvSignatureFailures(dir)).toEqual([notVerified])
  })

  it("rejects a signature by a key other than the published one", async () => {
    const { dir } = await signedCv()
    writeFileSync(join(dir, "public/fiona.asc"), (await signer()).armored)

    expect(await cvSignatureFailures(dir)).toEqual([notVerified])
  })

  it("rejects a text-mode signature, which covers normalised line endings rather than the bytes", async () => {
    const { dir, privateKey } = await signedCv()
    writeFileSync(
      join(dir, source),
      await detached(
        privateKey,
        await createMessage({ text: pdf.toString("latin1") })
      )
    )

    expect(await cvSignatureFailures(dir)).toEqual([notVerified])
  })

  it("rejects a digest other than SHA-512", async () => {
    const { dir } = await signedCv()
    const p256 = await generateKey({
      type: "ecc",
      curve: "nistP256",
      userIDs: [{ name: canary.name, email: canary.email }],
      format: "object",
    })
    writeFileSync(join(dir, "public/fiona.asc"), await keyArmor(p256.publicKey))
    writeFileSync(
      join(dir, source),
      await detached(
        p256.privateKey,
        await createMessage({ binary: pdf }),
        enums.hash.sha256
      )
    )

    expect(await cvSignatureFailures(dir)).toEqual([
      `public/cv.pdf.asc uses hash algorithm ${String(enums.hash.sha256)} where the policy requires SHA-512 (hash algorithm ${String(enums.hash.sha512)})`,
    ])
  })

  it.each([
    [
      "public/cv.pdf",
      /^public\/cv\.pdf is not readable; `bun run build` builds it: /,
    ],
    [
      "public/fiona.asc",
      /^public\/cv\.pdf\.asc not verified: public\/fiona\.asc is not readable: /,
    ],
  ])("reports a missing %s", async (file, message) => {
    const { dir } = await signedCv()
    unlinkSync(join(dir, file))

    expect(await cvSignatureFailures(dir)).toEqual([
      expect.stringMatching(message),
    ])
  })

  it("authorizes a signing subkey only when the given anchor's policy names it", async () => {
    const { dir } = await signedCv()
    const pair = await generateKey({
      type: "ecc",
      curve: "ed25519Legacy",
      userIDs: [{ name: canary.name, email: canary.email }],
      subkeys: [{ sign: true }],
      format: "object",
    })
    writeFileSync(join(dir, "public/fiona.asc"), await keyArmor(pair.publicKey))
    writeFileSync(
      join(dir, source),
      await detached(pair.privateKey, await createMessage({ binary: pdf }))
    )
    const subkey = (await pair.publicKey.getSigningKey())
      .getFingerprint()
      .toLowerCase()
    const anchor = join(dir, "anchor")
    cpSync(anchorDir, anchor, { recursive: true })
    const { policy, sha256 } = loadAnchor()
    const candidate = serializePolicy({
      ...policy,
      version: 2,
      epoch: policy.epoch + 1,
      predecessor: { epoch: policy.epoch, sha256 },
      correspondence: {
        fingerprint: "b".repeat(40),
        encryptionKey: "c".repeat(40),
        algorithm: 18,
        certificate: `/crypto/keys/${"b".repeat(40)}/${"d".repeat(64)}.asc`,
        certificateSha256: "d".repeat(64),
      },
      identities: policy.identities.map((identity) =>
        identity.role === "classical"
          ? {
              ...identity,
              algorithm: 19,
              classicalProfile: {
                curve: "nist-p521",
                keyVersion: 4,
                signingKeys: [subkey],
              },
            }
          : identity
      ),
    })
    writeFileSync(join(anchor, `${String(policy.epoch + 1)}.json`), candidate)
    writeFileSync(
      join(anchor, "pin.json"),
      JSON.stringify({ epoch: policy.epoch + 1, sha256: sha256Hex(candidate) })
    )

    expect(await cvSignatureFailures(dir)).toEqual([
      expect.stringMatching(
        new RegExp(
          `^public/cv\\.pdf\\.asc is signed by ${subkey}, which is neither the certificate's primary key nor a signing subkey the pinned policy authorizes; `,
          "iu"
        )
      ),
    ])
    expect(await cvSignatureFailures(dir, { anchorDir: anchor })).toEqual([])
  })

  it("runs in ascFailures beside the canary checks", async () => {
    const dir = withPublishedHistory(fixtureRoot())

    expect(
      await ascFailures({ root: dir, canary, anchorDir, today: releaseOpenDay })
    ).toEqual([
      "public/cv.pdf.asc is missing: the owner signs each CV build with `bun run cv sign`",
    ])
  })
})
