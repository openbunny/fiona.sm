import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import {
  type Message,
  createCleartextMessage,
  createMessage,
  generateKey,
  readPrivateKey,
  sign,
} from "openpgp"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import {
  combineToolResults,
  sopChecker,
  sopTools,
  unmetBackend,
} from "@/lib/pqc/checker"
import { VerifierUnavailableError } from "@/lib/pqc/verifier-types"

const encoder = new TextEncoder()
let bin: string
let testKey: { privateKey: string; publicKey: string }

const matching = (pattern: RegExp): unknown => expect.stringMatching(pattern)

async function detachedSignature(
  message: Message<Uint8Array> | Message<string>
): Promise<Uint8Array> {
  const signature: unknown = await sign({
    message,
    signingKeys: await readPrivateKey({ armoredKey: testKey.privateKey }),
    detached: true,
  })
  if (typeof signature !== "string")
    throw new Error("OpenPGP.js returned a non-armored detached signature")
  return encoder.encode(signature)
}

async function tool(name: string, script: string) {
  const path = join(bin, name)
  await writeFile(path, `#!/bin/sh\n${script}\n`)
  await chmod(path, 0o755)
  return path
}

const rsopvVersion = String.raw`printf "rpgpie 0.13.0\nrpgp 0.22.0\n- bzip2: no\n- pqc: yes\n"`
const sqopVersion = String.raw`printf "sequoia-sop 0.38.0\nOpenSSL 3.5.9\nSequoia 2.6.0\n"`

function sop(version: string, verify: string) {
  return `if [ "$1" = version ]; then ${version}; else ${verify}; fi`
}

const signingFingerprint = "a".repeat(64)
const primaryFingerprint = "b".repeat(64)
const otherFingerprint = "c".repeat(64)

beforeAll(async () => {
  testKey = await generateKey({
    type: "curve25519",
    userIDs: [{ name: "TEST-ONLY" }],
    format: "armored",
  })
  bin = await mkdtemp(join(tmpdir(), "pqc-checker-"))
  const binary = `echo "2026-12-04T00:00:00Z ${signingFingerprint.toUpperCase()} ${primaryFingerprint.toUpperCase()} mode:binary"`
  await tool("good-rsopv", sop(rsopvVersion, binary))
  await tool(
    "good-sqop",
    sop(
      sqopVersion,
      `echo "2026-12-04T00:00:00Z ${signingFingerprint} ${primaryFingerprint} mode:binary"`
    )
  )
  await tool(
    "text-sqop",
    sop(
      sqopVersion,
      `echo "2026-12-04T00:00:00Z ${signingFingerprint} ${primaryFingerprint} mode:text"`
    )
  )
  await tool(
    "text-rsopv",
    sop(
      rsopvVersion,
      `echo "2026-12-04T00:00:00Z ${signingFingerprint} ${primaryFingerprint} mode:text"`
    )
  )
  await tool(
    "other-sqop",
    sop(
      sqopVersion,
      `echo "2026-12-04T00:00:00Z ${otherFingerprint} ${primaryFingerprint} mode:binary"`
    )
  )
  await tool(
    "reversed-sqop",
    sop(
      sqopVersion,
      `echo "2026-12-04T00:00:00Z ${primaryFingerprint} ${signingFingerprint} mode:binary"`
    )
  )
  await tool(
    "later-sqop",
    sop(
      sqopVersion,
      `echo "2026-12-05T00:00:00Z ${signingFingerprint} ${primaryFingerprint} mode:binary"`
    )
  )
  await tool(
    "nettle-sqop",
    sop(String.raw`printf "Nettle 3.10\nSequoia 2.6.0\n"`, binary)
  )
  await tool(
    "old-sqop",
    sop(String.raw`printf "OpenSSL 3.5.9\nSequoia 2.5.1\n"`, binary)
  )
  await tool(
    "old-rsopv",
    sop(String.raw`printf "rpgp 0.21.1\n- pqc: yes\n"`, binary)
  )
  await tool(
    "classic-rsopv",
    sop(String.raw`printf "rpgp 0.22.0\n- pqc: no\n"`, binary)
  )
  await tool(
    "double-rsopv",
    sop(
      rsopvVersion,
      `echo "2026-12-04T00:00:00Z ${signingFingerprint} ${primaryFingerprint} mode:binary"; echo "2026-12-04T00:00:00Z ${otherFingerprint} ${primaryFingerprint} mode:binary"`
    )
  )
  await tool(
    "timeless-rsopv",
    sop(
      rsopvVersion,
      `echo "yesterday ${signingFingerprint} ${primaryFingerprint} mode:binary"`
    )
  )
  await tool(
    "timeless-sqop",
    sop(
      sqopVersion,
      `echo "yesterday ${signingFingerprint} ${primaryFingerprint} mode:binary"`
    )
  )
  await tool(
    "crash-rsopv",
    sop(rsopvVersion, 'echo "thread panicked" >&2; echo garbage; exit 101')
  )
  await tool("reject-rsopv", sop(rsopvVersion, "exit 3"))
  await tool("reject-sqop", sop(sqopVersion, "exit 3"))
  await tool("silent-rsopv", sop(rsopvVersion, "exit 0"))
  await tool("inspect-127", "exit 127")
  await tool("inspect-reject", 'echo "unexpected EOF" >&2; exit 1')
  await tool("inspect-garbage", "echo not json")
  await writeFile(join(bin, "inspect-not-executable"), "#!/bin/sh\n")
  await tool(
    "inspect",
    'echo \'{"fingerprint":"ABCD","version":6,"keys":[{"fingerprint":"ABCD","algorithmId":31,"signing":true,"certification":true,"encryption":false}]}\''
  )
  await mkdir(join(bin, "node_modules/.bin"), { recursive: true })
  await tool("node_modules/.bin/good-rsopv", sop(rsopvVersion, binary))
  await tool("node_modules/.bin/inspect", "echo '{}'")
})

afterAll(async () => {
  await rm(bin, { recursive: true, force: true })
})

const bytes = encoder.encode("x")

describe("combineToolResults", () => {
  it("requires a result from each verifier even when one has already accepted", () => {
    expect(
      combineToolResults([
        { kind: "valid", signers: ["a"], createdAt: undefined },
      ])
    ).toMatchObject({
      kind: "unavailable",
    })
  })

  it("requires both implementations to agree", () => {
    expect(
      combineToolResults([
        { kind: "valid", signers: ["a"], createdAt: undefined },
        { kind: "valid", signers: ["a"], createdAt: undefined },
      ])
    ).toEqual({ kind: "valid", signers: ["a"], createdAt: undefined })
    expect(
      combineToolResults([
        { kind: "valid", signers: ["a"], createdAt: undefined },
        { kind: "valid", signers: ["b"], createdAt: undefined },
      ]).kind
    ).toBe("disagreement")
    expect(
      combineToolResults([
        { kind: "valid", signers: ["a"], createdAt: undefined },
        { kind: "invalid", detail: "x" },
      ]).kind
    ).toBe("disagreement")
    expect(
      combineToolResults([
        { kind: "invalid", detail: "x" },
        { kind: "invalid", detail: "y" },
      ]).kind
    ).toBe("invalid")
    expect(
      combineToolResults([
        { kind: "unavailable", detail: "x" },
        { kind: "valid", signers: ["a"], createdAt: undefined },
      ]).kind
    ).toBe("unavailable")
  })

  it("reports an unavailable verifier even when the other one rejects, in either order", () => {
    const unavailable = {
      kind: "unavailable",
      detail: "sqop did not run",
    } as const
    const invalid = { kind: "invalid", detail: "rsopv exited 3" } as const
    expect(combineToolResults([unavailable, invalid])).toEqual(unavailable)
    expect(combineToolResults([invalid, unavailable])).toEqual(unavailable)
  })
})

describe("unmetBackend", () => {
  it("compares versions numerically, not as strings", () => {
    const [rsopv] = sopTools(["rsopv", "sqop"])
    expect(rsopv && unmetBackend(rsopv, "rpgp 0.100.0\n- pqc: yes")).toBe(
      undefined
    )
    expect(rsopv && unmetBackend(rsopv, "rpgp 0.9.9\n- pqc: yes")).toMatch(
      /0\.22\.0/u
    )
    expect(rsopv && unmetBackend(rsopv, "rpgp 1.0.0\n- pqc: yes")).toBe(
      undefined
    )
  })
})

describe("sopChecker", () => {
  const tools = (rsopv: string, sqop: string) =>
    sopTools([join(bin, rsopv), join(bin, sqop)])
  const verify = async (rsopv: string, sqop: string) =>
    sopChecker(tools(rsopv, sqop)).verifyDetached(
      "composite",
      bytes,
      bytes,
      bytes
    )

  it("accepts a signature both implementations verify with the same signers", async () => {
    expect(await verify("good-rsopv", "good-sqop")).toEqual({
      kind: "valid",
      signers: [primaryFingerprint],
      signingFingerprint: signingFingerprint,
      createdAt: "2026-12-04T00:00:00Z",
    })
  })

  it.each([
    ["good-rsopv", "later-sqop"],
    ["good-rsopv", "other-sqop"],
  ] as const)(
    "reports disagreement on different signature times or signers: %s / %s",
    async (rsopv, sqop) => {
      expect((await verify(rsopv, sqop)).kind).toBe("disagreement")
    }
  )

  it("requires the same signing and primary fingerprints in their respective positions", async () => {
    expect((await verify("good-rsopv", "reversed-sqop")).kind).toBe(
      "disagreement"
    )
  })

  it("classifies one tool's operational crash as a rejection, so the pair reads as disagreement", async () => {
    expect(await verify("crash-rsopv", "good-sqop")).toMatchObject({
      kind: "disagreement",
      detail: matching(/exited 101/u),
    })
  })

  it.each([
    ["reject-rsopv", "good-sqop", "disagreement"],
    ["silent-rsopv", "reject-sqop", "invalid"],
  ] as const)(
    "reports one rejection as disagreement and two as invalid: %s / %s is %s",
    async (rsopv, sqop, kind) => {
      expect((await verify(rsopv, sqop)).kind).toBe(kind)
    }
  )

  it("rejects text-mode signatures", async () => {
    expect(await verify("text-rsopv", "text-sqop")).toMatchObject({
      kind: "invalid",
      detail: matching(/mode:text/u),
    })
  })

  it.each([
    ["double-rsopv", "good-sqop", "disagreement"],
    ["timeless-rsopv", "timeless-sqop", "invalid"],
  ] as const)(
    "requires one verification with a signature time: %s / %s is %s",
    async (rsopv, sqop, kind) => {
      expect((await verify(rsopv, sqop)).kind).toBe(kind)
    }
  )

  it.each([
    ["absent", "good-sqop", /not installed/u],
    ["good-rsopv", "nettle-sqop", /OpenSSL 3\.5/u],
    ["good-rsopv", "old-sqop", /Sequoia 2\.6\.0/u],
    ["old-rsopv", "good-sqop", /rPGP 0\.22\.0 or later/u],
    ["classic-rsopv", "good-sqop", /pqc feature/u],
    ["node_modules/.bin/good-rsopv", "good-sqop", /inside node_modules/u],
  ] as const)(
    "fails closed on a missing binary or a backend below the floor: %s / %s",
    async (rsopv, sqop, reason) => {
      expect(await verify(rsopv, sqop)).toEqual({
        kind: "unavailable",
        detail: matching(reason),
      })
    }
  )

  it("parses certificate facts through the inspector", async () => {
    const facts = await sopChecker(
      tools("good-rsopv", "good-sqop"),
      join(bin, "inspect")
    ).inspectCertificate("composite", bytes)
    expect(facts).toEqual({
      fingerprint: "abcd",
      version: 6,
      keys: [
        {
          fingerprint: "abcd",
          algorithmId: 31,
          signing: true,
          certification: true,
          encryption: false,
        },
      ],
    })
  })

  it("verifies classical detached signatures with OpenPGP.js", async () => {
    const { publicKey } = testKey
    const data = encoder.encode("policy bytes\n")
    const signature = await detachedSignature(
      await createMessage({ binary: data })
    )
    const checker = sopChecker(tools("good-rsopv", "good-sqop"))
    const valid = await checker.verifyDetached(
      "classical",
      encoder.encode(publicKey),
      data,
      signature
    )
    expect(valid).toMatchObject({
      kind: "valid",
      createdAt: matching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/u),
    })
    const tampered = await checker.verifyDetached(
      "classical",
      encoder.encode(publicKey),
      encoder.encode("policy bytes!\n"),
      signature
    )
    expect(tampered.kind).toBe("invalid")
    const textSignature = await detachedSignature(
      await createMessage({ text: "policy bytes\n" })
    )
    expect(
      await checker.verifyDetached(
        "classical",
        encoder.encode(publicKey),
        data,
        textSignature
      )
    ).toMatchObject({
      kind: "invalid",
      detail: matching(/binary \(type 0x00\)/u),
    })
    const clear = await checker.verifyClearsigned(
      encoder.encode(publicKey),
      data
    )
    expect(clear.kind).toBe("invalid")
  })
})

describe("sopChecker certificate inspection", () => {
  const inspect = (inspector: string) =>
    sopChecker(sopTools(), join(bin, inspector)).inspectCertificate(
      "composite",
      bytes
    )

  it.each([
    "absent",
    "inspect-not-executable",
    "inspect-127",
    "node_modules/.bin/inspect",
  ])("reports %s as an unavailable verifier", async (inspector) => {
    await expect(inspect(inspector)).rejects.toBeInstanceOf(
      VerifierUnavailableError
    )
  })

  it.each(["inspect-reject", "inspect-garbage"])(
    "reports output of %s as a malformed certificate",
    async (inspector) => {
      const failure = await inspect(inspector).catch((error: unknown) => error)
      expect(failure).toBeInstanceOf(Error)
      expect(failure).not.toBeInstanceOf(VerifierUnavailableError)
    }
  )

  it("keeps a clearsigned statement unverified when the inspector is missing", async () => {
    const { privateKey, publicKey } = testKey
    const statement = await sign({
      message: await createCleartextMessage({ text: "statement\n" }),
      signingKeys: await readPrivateKey({ armoredKey: privateKey }),
    })
    const verify = (inspector: string) =>
      sopChecker(sopTools(), join(bin, inspector)).verifyClearsigned(
        encoder.encode(publicKey),
        encoder.encode(statement)
      )
    expect(await verify("absent")).toMatchObject({
      kind: "unavailable",
      detail: matching(/not installed/u),
    })
    expect((await verify("inspect-reject")).kind).toBe("invalid")
  })
})
