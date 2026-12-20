import { spawnSync } from "node:child_process"
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"

import { afterEach, describe, expect, it, vi } from "vitest"

import {
  type FinalizeDeps,
  resignCommands,
  finalizeStaging,
  checkedPin,
  freezeInputs,
  freezePin,
  overlaySite,
  planActivation,
  requireClassicallySigned,
  signingCommands,
  writeStaging,
} from "@/lib/pqc/ceremony"
import type { Evaluation } from "@/lib/pqc/evaluate"
import type {
  CertificateFacts,
  Checker,
  ClearsignedOutcome,
} from "@/lib/pqc/verifier-types"
import { loadRoot } from "@/lib/pqc/anchor"
import {
  type ClassicalProfile,
  type ParsedPolicy,
  artifactSignaturePath,
  certificatePath,
  sha256Hex,
} from "@/lib/pqc/policy"

const encoder = new TextEncoder()
const composite = "b".repeat(64)
const hashBased = "c".repeat(64)

function cert(
  fingerprint: string,
  algorithmId: number,
  expires: string | null = null
) {
  const facts: CertificateFacts = {
    fingerprint,
    version: 6,
    keys: [
      {
        fingerprint,
        algorithmId,
        signing: true,
        certification: true,
        encryption: false,
        expires,
      },
    ],
  }
  return encoder.encode(JSON.stringify(facts))
}

function ed25519Facts(fingerprint: string): CertificateFacts {
  return {
    fingerprint,
    version: 4,
    uidBindingHashes: [10],
    keys: [
      {
        fingerprint,
        algorithmId: 22,
        bindingHash: 10,
        backSignatureHashes: [],
        signing: true,
        certification: true,
        encryption: false,
      },
    ],
  }
}
const classicalCert = encoder.encode(
  JSON.stringify(ed25519Facts("4820fa938ba2573de08e4fad45b4b5460d72a034"))
)
const now = new Date("2026-12-10T00:00:00Z")

const checker = {
  inspectCertificate: (_role, bytes) =>
    Promise.resolve(
      JSON.parse(new TextDecoder().decode(bytes)) as CertificateFacts
    ),
  verifyDetached: () => Promise.resolve({ kind: "invalid", detail: "unused" }),
  verifyClearsigned: () =>
    Promise.resolve({ kind: "invalid", detail: "unused" }),
  clearsignedText: () => Promise.reject(new Error("unused")),
} satisfies Checker

async function plan() {
  return planActivation({
    anchor: loadRoot(),
    identities: [
      { role: "composite", certificate: cert(composite, 31) },
      { role: "hash-based", certificate: cert(hashBased, 34) },
    ],
    phase: "dual",
    issued: "2026-12-05T00:00:00Z",
    expires: "2027-06-01T00:00:00Z",
    checker,
    classicalCertificate: classicalCert,
    now,
  })
}

const dirs: string[] = []
afterEach(async () => {
  for (const dir of dirs.splice(0))
    await rm(dir, { recursive: true, force: true })
})
async function scratch() {
  const dir = await mkdtemp(join(tmpdir(), "pqc-ceremony-"))
  dirs.push(dir)
  return dir
}

const authenticated = (epoch: number, sha256: string): Evaluation => ({
  status: "authenticated",
  epoch,
  phase: "dual",
  policySha256: sha256,
  localHistory: "first-observation",
  externalWitness: null,
  policyValidity: "valid",
  artifactChecks: {},
  findings: [],
  nextState: undefined,
})

type FakeDeps = Pick<FinalizeDeps, "evaluate" | "runGate">

function finalizeDeps(gateOk = true): FakeDeps & {
  seen: Uint8Array[]
  anchors: string[]
  gates: { pinned: string; root: string | undefined }[]
} {
  const seen: Uint8Array[] = []
  const anchors: string[] = []
  const gates: { pinned: string; root: string | undefined }[] = []
  return {
    seen,
    anchors,
    gates,
    async evaluate({ anchor, reader }) {
      anchors.push(anchor.sha256)
      const bytes =
        (await reader.read("/crypto/policy/1.json")) ?? new Uint8Array()
      seen.push(bytes)
      return authenticated(1, sha256Hex(bytes))
    },
    runGate(_site, pinned, _checker, _now, root) {
      gates.push({ pinned: pinned.sha256, root: root?.sha256 })
      return Promise.resolve({
        ok: gateOk,
        phase: "dual",
        epoch: 1,
        findings: gateOk
          ? []
          : [
              {
                code: "MISSING_SIGNATURE",
                severity: "error",
                subject: "/canary.asc",
                detail: "stub",
              },
            ],
      })
    },
  }
}

function finalizeAt(
  staging: string,
  site: string,
  anchorDir: string,
  deps: FakeDeps,
  anchor = loadRoot(),
  beforePin?: (pinned: ParsedPolicy) => Promise<void>
) {
  return finalizeStaging(
    { staging, site, anchorDir, lockRoot: anchorDir, checker, now, beforePin },
    { ...deps, loadAnchor: () => anchor, loadRoot: () => loadRoot() }
  )
}

describe("planActivation", () => {
  it("chains the next epoch to the pinned anchor and lists every signature", async () => {
    const result = await plan()
    const anchor = loadRoot()
    expect(result.policy.policy.epoch).toBe(anchor.policy.epoch + 1)
    expect(result.policy.policy.predecessor).toEqual({
      epoch: 0,
      sha256: anchor.sha256,
    })
    expect(
      [...result.files.keys()].some((path) =>
        path.startsWith(`/crypto/keys/${composite}/`)
      )
    ).toBe(true)
    expect(certificatePath(composite, "a".repeat(64))).toBe(
      `/crypto/keys/${composite}/${"a".repeat(64)}.asc`
    )
    const outputs = result.steps.map((step) => step.output)
    expect(outputs).toContain(artifactSignaturePath("/canary.asc", hashBased))
    expect(
      outputs.filter((o) => o.startsWith("/crypto/policy/1.json."))
    ).toHaveLength(3)
  })

  it("rejects a certificate without its primary key", async () => {
    const broken = encoder.encode(
      JSON.stringify({ fingerprint: composite, version: 6, keys: [] })
    )
    await expect(
      planActivation({
        anchor: loadRoot(),
        identities: [{ role: "composite", certificate: broken }],
        phase: "dual",
        issued: "2026-12-05T00:00:00Z",
        expires: "2027-06-01T00:00:00Z",
        checker,
        classicalCertificate: classicalCert,
        now,
      })
    ).rejects.toThrow(/primary key/u)
  })

  const ed25519 = ed25519Facts("4820fa938ba2573de08e4fad45b4b5460d72a034")
  const [ed25519Primary] = ed25519.keys
  it.each([
    [
      "a SHA-256 user id binding",
      { ...ed25519, uidBindingHashes: [8] },
      "a user id binding uses hash algorithm 8",
    ],
    [
      "a SHA-256 key binding",
      { ...ed25519, keys: [{ ...ed25519Primary, bindingHash: 8 }] },
      `the binding of key ${ed25519.fingerprint} uses hash algorithm 8`,
    ],
    [
      "a SHA-256 cross-certification",
      { ...ed25519, keys: [{ ...ed25519Primary, backSignatureHashes: [8] }] },
      `the cross-certification of key ${ed25519.fingerprint} uses hash algorithm 8`,
    ],
    [
      "an unreported user id binding digest",
      { ...ed25519, uidBindingHashes: undefined },
      "a user id binding uses hash algorithm undefined",
    ],
  ])(
    "refuses to pin an Ed25519 classical key with %s",
    async (_name, facts, detail) => {
      await expect(
        planActivation({
          anchor: loadRoot(),
          identities: [],
          phase: "dual",
          issued: "2026-12-05T00:00:00Z",
          expires: "2027-06-01T00:00:00Z",
          checker,
          classicalCertificate: encoder.encode(JSON.stringify(facts)),
          now,
        })
      ).rejects.toThrow(
        `${detail} where the policy requires SHA-512 (hash algorithm 10)`
      )
    }
  )
})

describe("signingCommands", () => {
  const frozen = new Map([
    ["/crypto/policy/1.json", "/w/inputs/3.json"],
    ["/canary.asc", "/w/inputs/0.asc"],
    ["/posts.asc", "/w/inputs/1.asc"],
    ["/.well-known/security.txt", "/w/inputs/2.txt"],
  ])

  it("asks once per key, signs the verified copies and stops at the first failure", async () => {
    const lines = signingCommands(
      await plan(),
      "/s",
      "/site",
      { incoming: { composite: "/k/c", "hash-based": "/k/h" } },
      "/w",
      frozen,
      undefined,
      { lockRoot: "/checkout" }
    )
    expect(lines.slice(0, 5)).toEqual([
      `pqc_lock='/checkout/.signing.lock'`,
      `( set -o noclobber; echo $$ > "$pqc_lock" ) 2>/dev/null || { echo '/checkout/.signing.lock exists: a renewal, signing or finalize is running, or one was interrupted; nothing was signed' >&2; exit 1; }`,
      `trap 'rm -f -- "$pqc_lock"' EXIT`,
      `pqc_run="$(mktemp -d '/w/run.XXXXXX')" || exit 1`,
      `trap 'rm -rf -- "$pqc_run"; rm -f -- "$pqc_lock"' EXIT`,
    ])
    const prompts = lines.filter((line) => line.startsWith("IFS= read -rs -p "))
    expect(prompts).toEqual([
      `IFS= read -rs -p 'composite key ${composite.slice(0, 16)} password: ' pqc_password_${composite.slice(0, 16)} < '/dev/tty' || exit 1`,
      expect.stringMatching(
        /^IFS= read -rs -p 'hash-based key [0-9a-f]{16} password: ' pqc_password_[0-9a-f]{16} < '\/dev\/tty' \|\| exit 1$/u
      ),
    ])
    expect(lines.join("\n")).not.toContain("PQC_PASSWORD_INPUT")
    const firstPrompt = lines.findIndex((line) =>
      line.startsWith("IFS= read -rs -p ")
    )
    const checks = lines.filter((line) => line.startsWith("cmp -s "))
    expect(
      checks.filter((line) => lines.indexOf(line) < firstPrompt)
    ).toHaveLength(4)
    for (const prompt of prompts) {
      expect(lines[lines.indexOf(prompt) + 1]).toBe("echo")
    }
    const classical = lines.filter((line) => line.startsWith("gpg "))
    expect(classical).toEqual([
      `gpg --digest-algo SHA512 --local-user 4820FA938BA2573DE08E4FAD45B4B5460D72A034! --no-textmode --detach-sign --armor --output "$pqc_run/0.sig" '/w/inputs/3.json' || exit 1`,
    ])
    const pq = lines.filter((line) => line.startsWith("sqop sign"))
    expect(pq.length).toBeGreaterThan(0)
    for (const line of pq) {
      expect(line).toMatch(
        /^sqop sign --with-key-password=@FD:3 '[^']+' < '[^']+' > "\$pqc_run\/\d+\.sig" 3< <\(printf %s "\$pqc_password_[0-9a-f]{16}"\) \|\| exit 1$/u
      )
      expect(line).not.toContain("/dev/tty")
      expect(line).not.toContain("'/site/")
    }
    expect(pq.some((line) => line.includes("'/k/c' < '/w/inputs/0.asc'"))).toBe(
      true
    )
    expect(pq.some((line) => line.includes("'/k/h' < "))).toBe(true)
    expect(lines).toContain(
      `cmp -s '/w/inputs/0.asc' '/site/canary.asc' || { echo '/site/canary.asc changed after it was verified; nothing was signed' >&2; exit 1; }`
    )
    const moves = lines.filter((l) => l.startsWith("{ [ ! -d "))
    expect(moves.length).toBeGreaterThan(0)
    for (const line of moves) {
      expect(line).toMatch(
        /^\{ \[ ! -d ('\/s\/[^']+\.sig') \] && mv -- "\$pqc_run\/\d+\.sig" \1 && \[ -f \1 \]; \} \|\| exit 1$/u
      )
    }
    expect(lines.at(-1)).toMatch(
      /^unset pqc_password_[0-9a-f]{16} pqc_password_[0-9a-f]{16}$/u
    )
    expect(lines.join("\n")).not.toMatch(/\.partial/u)
  })

  it("refuses to sign a site artifact without a verified copy", async () => {
    const result = await plan()
    expect(() =>
      signingCommands(
        result,
        "/s",
        "/site",
        { incoming: { composite: "/k/c", "hash-based": "/k/h" } },
        "/w",
        new Map(),
        undefined,
        { lockRoot: "/checkout" }
      )
    ).toThrow(/no verified copy/u)
  })

  it.each([
    ["hash-based", { composite: "/k/c" }, "--hash-key"],
    ["composite", { "hash-based": "/k/h" }, "--composite-key"],
  ] as const)(
    "names the %s key's own flag when its file was not given",
    async (role, incoming, flag) => {
      const result = await plan()
      expect(() =>
        signingCommands(
          result,
          "/s",
          "/site",
          { incoming },
          "/w",
          frozen,
          undefined,
          { lockRoot: "/checkout" }
        )
      ).toThrow(
        new RegExp(
          `the ${role} key [0-9a-f]{16} must sign; pass its file with ${flag}$`,
          "u"
        )
      )
    }
  )

  it("refuses a detached classical signature instead of asking for a key file", async () => {
    const { policy } = (await plan()).policy
    const [first, ...rest] = policy.artifacts
    if (!first) throw new Error("fixture policy lacks artifacts")
    const classical = policy.identities.find(
      (identity) => identity.role === "classical"
    )
    if (!classical) throw new Error("fixture policy lacks a classical key")
    const output = artifactSignaturePath(first.path, classical.fingerprint)
    const detached = {
      ...policy,
      artifacts: [
        { ...first, signatures: { classical: output, ...first.signatures } },
        ...rest,
      ],
    }
    expect(() =>
      resignCommands(
        detached,
        "/site",
        { incoming: { composite: "/k/c", "hash-based": "/k/h" } },
        "/w",
        frozen,
        undefined,
        { lockRoot: "/checkout" }
      )
    ).toThrow(
      `the classical key ${classical.fingerprint.slice(0, 16)} must sign ${output}; it signs with gpg on its card, and pqc resign prints commands only for the files passed with --composite-key and --hash-key`
    )
  })

  it("takes the checkout's lock whatever site directory it signs for", async () => {
    const result = await plan()
    const lockLine = (site: string) =>
      resignCommands(
        result.policy.policy,
        site,
        { incoming: { composite: "/k/c", "hash-based": "/k/h" } },
        "/w",
        frozen,
        undefined,
        { lockRoot: "/checkout" }
      ).find((line) => line.startsWith("pqc_lock="))
    expect(lockLine("/checkout/public")).toBe(
      `pqc_lock='/checkout/.signing.lock'`
    )
    expect(lockLine("/elsewhere/out")).toBe(lockLine("/checkout/public"))
  })
})

describe("generated signing scripts, run with stub signers", () => {
  async function fixture() {
    const root = await scratch()
    const bin = join(root, "bin")
    const site = join(root, "site")
    const work = join(root, "work")
    await mkdir(bin)
    await mkdir(join(site, "crypto", "signatures", ".well-known"), {
      recursive: true,
    })
    await mkdir(work, { mode: 0o700 })
    await mkdir(join(site, ".well-known"))
    await writeFile(join(site, "canary.asc"), "canary")
    await writeFile(join(site, "posts.asc"), "posts")
    await writeFile(join(site, ".well-known", "security.txt"), "security")
    await writeFile(
      join(bin, "sqop"),
      [
        "#!/bin/bash",
        'if [[ "$1" == verify ]]; then echo "$2 $3" >> "$STUB_COUNT.verified"; exit "${STUB_VERIFY_FAIL:-0}"; fi',
        '[[ -n "${STUB_EDIT:-}" ]] && echo edited > "$STUB_EDIT"',
        'count=$(( $(cat "$STUB_COUNT" 2>/dev/null || echo 0) + 1 ))',
        'echo "$count" > "$STUB_COUNT"',
        'IFS= read -r password <&3 || [[ -n "$password" ]]',
        '[[ "$password" == "$STUB_PASSWORD" ]] || exit 9',
        '[[ "$count" == "${STUB_FAIL_ON:-0}" ]] && exit 3',
        'printf "signature %s\\n" "$(cat)"',
      ].join("\n"),
      { mode: 0o755 }
    )
    const password = "  stub password\t "
    await writeFile(join(root, "password"), `${password}\n`)
    await mkdir(join(root, "anchor"))
    const pinned = (await plan()).policy
    await writeFile(
      join(root, "anchor", "pin.json"),
      `${JSON.stringify({ epoch: pinned.policy.epoch, sha256: pinned.sha256 })}\n`
    )
    const pin = await freezePin(
      work,
      await checkedPin(join(root, "anchor"), pinned)
    )
    return { root, bin, site, work, password, pin }
  }

  async function script(
    f: Awaited<ReturnType<typeof fixture>>,
    only?: string,
    passwordInput = join(f.root, "password")
  ) {
    const { policy } = (await plan()).policy
    const verified = new Map<string, Uint8Array>()
    for (const artifact of policy.artifacts) {
      if (only && artifact.path !== only) continue
      verified.set(
        artifact.path,
        new Uint8Array(await readFile(join(f.site, artifact.path)))
      )
    }
    const lines = resignCommands(
      policy,
      f.site,
      { incoming: { composite: "/k/c", "hash-based": "/k/h" } },
      f.work,
      await freezeInputs(f.work, verified),
      only,
      { lockRoot: f.root, pin: f.pin, passwordInput }
    )
    const file = join(f.root, "sign.sh")
    await writeFile(file, `${lines.join("\n")}\n`)
    return file
  }

  function run(
    f: Awaited<ReturnType<typeof fixture>>,
    file: string,
    failOn = 0,
    extra: Record<string, string> = {}
  ) {
    return spawnSync("/bin/bash", ["-euo", "pipefail", file], {
      env: {
        NODE_ENV: "test",
        PATH: `${f.bin}:/usr/bin:/bin`,
        STUB_COUNT: join(f.root, "count"),
        STUB_FAIL_ON: String(failOn),
        STUB_PASSWORD: f.password,
        ...extra,
      },
      encoding: "utf8",
    })
  }

  async function signatures(site: string) {
    const found = await readdir(join(site, "crypto"), {
      recursive: true,
      withFileTypes: true,
    })
    return found
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name)
      .sort()
  }

  async function count(root: string) {
    return Number((await readFile(join(root, "count"), "utf8")).trim())
  }

  it("signs every artifact with both keys and removes its working files", async () => {
    const f = await fixture()
    const result = run(f, await script(f))
    expect(result.status).toBe(0)
    expect(await count(f.root)).toBe(6)
    expect(await signatures(f.site)).toHaveLength(6)
    expect(
      await readFile(
        join(f.site, artifactSignaturePath("/canary.asc", composite).slice(1)),
        "utf8"
      )
    ).toBe("signature canary\n")
    await expect(readdir(f.work)).rejects.toThrow(/ENOENT/u)
  })

  it("stops at the first failed signature and leaves no temporary file in the site", async () => {
    const f = await fixture()
    const result = run(f, await script(f), 2)
    expect(result.status).toBe(1)
    expect(await count(f.root)).toBe(2)
    expect(await signatures(f.site)).toHaveLength(1)
    const everything = await readdir(f.site, { recursive: true })
    expect(
      everything.some((name) => /partial|tmp|\.sig\.|run\./u.test(String(name)))
    ).toBe(false)
    await expect(readdir(f.work)).rejects.toThrow(/ENOENT/u)
  })

  it("checks each new signature against the pinned certificate before it replaces the published one", async () => {
    const f = await fixture()
    const ok = run(f, await script(f, "/canary.asc"))
    expect(ok.status).toBe(0)
    const verified = (
      await readFile(join(f.root, "count.verified"), "utf8")
    ).trim()
    expect(verified.split("\n")).toHaveLength(2)
    for (const line of verified.split("\n")) {
      expect(line).toMatch(
        new RegExp(
          `^\\S+\\.sig ${f.site}/crypto/keys/[0-9a-f]+/[0-9a-f]{64}\\.asc$`,
          "u"
        )
      )
    }
  })

  it("replaces nothing when a new signature does not verify against the pinned certificate", async () => {
    const f = await fixture()
    const result = run(f, await script(f, "/canary.asc"), 0, {
      STUB_VERIFY_FAIL: "1",
    })
    expect(result.status).toBe(1)
    expect(result.stderr).toMatch(
      /does not verify against .+, the certificate the pinned policy names/u
    )
    expect(await signatures(f.site)).toEqual([])
  })

  it("replaces nothing when the artifact changes while it is being signed", async () => {
    const f = await fixture()
    const result = run(f, await script(f, "/canary.asc"), 0, {
      STUB_EDIT: join(f.site, "canary.asc"),
    })
    expect(result.status).toBe(1)
    expect(result.stderr).toMatch(/were not replaced; rerun the whole script/u)
    expect(await signatures(f.site)).toEqual([])
  })

  it("stops before any signature when the password cannot be read", async () => {
    const f = await fixture()
    const file = await script(f, undefined, join(f.root, "absent"))
    const result = run(f, file)
    expect(result.status).toBe(1)
    await expect(readFile(join(f.root, "count"))).rejects.toThrow(/ENOENT/u)
    expect(await signatures(f.site)).toEqual([])
  })

  it("refuses to replace a signature when the artifact changed after it was verified", async () => {
    const f = await fixture()
    const file = await script(f, "/canary.asc")
    await writeFile(join(f.site, "canary.asc"), "canary, edited")
    const result = run(f, file)
    expect(result.status).toBe(1)
    expect(result.stderr).toMatch(/changed after it was verified/u)
    expect(await signatures(f.site)).toEqual([])
  })

  it("reads each password byte for byte, keeping leading and trailing whitespace", async () => {
    const f = await fixture()
    const result = run(f, await script(f, "/canary.asc"))
    expect(result.status).toBe(0)
    expect(await count(f.root)).toBe(2)
  })

  it("checks the inputs and the pin before asking for a password", async () => {
    const f = await fixture()
    const file = await script(f, "/canary.asc", join(f.root, "absent"))
    await writeFile(join(f.root, "anchor", "pin.json"), '{"epoch":2}\n')
    const result = run(f, file)
    expect(result.status).toBe(1)
    expect(result.stderr).toMatch(
      /pin\.json changed after it was verified; nothing was signed/u
    )
    await expect(readFile(join(f.root, "count"))).rejects.toThrow(/ENOENT/u)
  })

  it("refuses to sign while the signing lock is held, and leaves the lock", async () => {
    const f = await fixture()
    const file = await script(f, "/canary.asc")
    const lock = join(f.root, ".signing.lock")
    await writeFile(lock, "1\n")
    const result = run(f, file)
    expect(result.status).toBe(1)
    expect(result.stderr).toMatch(/\.signing\.lock exists/u)
    expect(await readFile(lock, "utf8")).toBe("1\n")
    await expect(readFile(join(f.root, "count"))).rejects.toThrow(/ENOENT/u)
  })

  it("releases the lock when it finishes or fails", async () => {
    const f = await fixture()
    expect(run(f, await script(f), 2).status).toBe(1)
    await expect(readFile(join(f.root, ".signing.lock"))).rejects.toThrow(
      /ENOENT/u
    )
  })

  it("refuses a pin that advanced after the policy was loaded", async () => {
    const root = await scratch()
    const loaded = (await plan()).policy
    await writeFile(
      join(root, "pin.json"),
      `${JSON.stringify({ epoch: loaded.policy.epoch + 1, sha256: "e".repeat(64) })}\n`
    )
    await expect(checkedPin(root, loaded)).rejects.toThrow(
      /no longer names epoch 1/u
    )
  })

  it("refuses to move a signature onto a directory", async () => {
    const f = await fixture()
    const file = await script(f, "/canary.asc")
    const output = join(
      f.site,
      artifactSignaturePath("/canary.asc", composite).slice(1)
    )
    await mkdir(output, { recursive: true })
    const result = run(f, file)
    expect(result.status).toBe(1)
    expect(await readdir(output)).toEqual([])
  })
})

describe("staging and finalize", () => {
  it("stages without overwriting, overlays and promotes atomically", async () => {
    const staging = await scratch()
    const site = await scratch()
    const anchors = await scratch()
    const result = await plan()
    await writeStaging(staging, result)
    await expect(writeStaging(staging, result)).rejects.toThrow()
    await writeFile(join(site, "canary.asc"), "base")
    const overlay = overlaySite(staging, site)
    expect(await overlay.read("/canary.asc")).toEqual(
      new Uint8Array(Buffer.from("base"))
    )
    expect(await overlay.read("/crypto/policy/1.json")).toEqual(
      result.policy.bytes
    )

    await expect(
      finalizeAt(staging, site, anchors, {
        ...finalizeDeps(),
        evaluate: () =>
          Promise.resolve({
            ...authenticated(1, result.policy.sha256),
            status: "failed",
          }),
      })
    ).rejects.toThrow(/nothing was promoted/u)
    expect(await readdir(anchors)).toEqual([])

    const deps = finalizeDeps()
    const outcome = await finalizeAt(staging, site, anchors, deps)
    expect(outcome.kind).toBe("promoted")
    const promoted = outcome.files
    expect(promoted).toContain("/crypto/policy/1.json")
    expect((await readdir(anchors)).sort()).toEqual(["1.json", "pin.json"])
    expect(await readFile(join(anchors, "1.json"))).toEqual(
      Buffer.from(result.policy.bytes)
    )
    expect(
      JSON.parse(await readFile(join(anchors, "pin.json"), "utf8"))
    ).toEqual({
      epoch: 1,
      sha256: result.policy.sha256,
    })
  })

  it("refuses to promote files the policy does not name, or over different content", async () => {
    const result = await plan()
    const staging = await scratch()
    await writeStaging(staging, result)
    await mkdir(join(staging, "crypto", "keys"), { recursive: true })
    await writeFile(join(staging, "crypto", "keys", ".DS_Store"), "stray")
    await expect(
      finalizeAt(staging, await scratch(), await scratch(), finalizeDeps())
    ).rejects.toThrow(/does not name it/u)

    const clean = await scratch()
    await writeStaging(clean, result)
    const site = await scratch()
    const policyFile = join(site, "crypto", "policy", "1.json")
    await mkdir(dirname(policyFile), { recursive: true })
    await writeFile(policyFile, "old")
    await expect(
      finalizeAt(clean, site, await scratch(), finalizeDeps())
    ).rejects.toThrow(/different content/u)
  })
})

describe("ceremony hardening", () => {
  it("creates every signature output directory in staging", async () => {
    const staging = await scratch()
    const result = await plan()
    await writeStaging(staging, result)
    for (const step of result.steps) {
      const { stat } = await import("node:fs/promises")
      expect(
        (await stat(dirname(join(staging, step.output)))).isDirectory()
      ).toBe(true)
    }
  })

  it("refuses a TEST-ONLY certificate", async () => {
    const testOnly = encoder.encode(
      JSON.stringify({
        fingerprint: composite,
        version: 6,
        userIds: ["TEST-ONLY x"],
        keys: [
          {
            fingerprint: composite,
            algorithmId: 31,
            signing: true,
            certification: true,
            encryption: false,
          },
        ],
      })
    )
    await expect(
      planActivation({
        anchor: loadRoot(),
        identities: [{ role: "composite", certificate: testOnly }],
        phase: "dual",
        issued: "2026-12-05T00:00:00Z",
        expires: "2027-06-01T00:00:00Z",
        checker,
        classicalCertificate: classicalCert,
        now,
      })
    ).rejects.toThrow(/TEST-ONLY/u)
  })

  it("promotes exactly the bytes it verified, even if the staging changes meanwhile", async () => {
    const staging = await scratch()
    const site = await scratch()
    const anchors = await scratch()
    const result = await plan()
    await writeStaging(staging, result)
    const deps = finalizeDeps()
    const outcome = await finalizeAt(staging, site, anchors, {
      ...deps,
      async evaluate(input) {
        const verdict = await deps.evaluate(input)
        await writeFile(join(staging, "crypto", "policy", "1.json"), "swapped")
        return verdict
      },
    })
    expect(outcome.kind).toBe("promoted")
    expect(deps.seen).toEqual([result.policy.bytes])
    expect(await readFile(join(site, "crypto", "policy", "1.json"))).toEqual(
      Buffer.from(result.policy.bytes)
    )
    expect(await readFile(join(anchors, "1.json"))).toEqual(
      Buffer.from(result.policy.bytes)
    )
  })

  it("refuses a symlinked site directory", async () => {
    const staging = await scratch()
    const site = await scratch()
    const result = await plan()
    await writeStaging(staging, result)
    const { symlink } = await import("node:fs/promises")
    await symlink(await scratch(), join(site, "crypto"))
    await expect(
      finalizeAt(staging, site, await scratch(), finalizeDeps())
    ).rejects.toThrow(/symbolic link/u)
  })

  it("on a retry, reports success only when the published chain still verifies", async () => {
    const staging = await scratch()
    const site = await scratch()
    const anchors = await scratch()
    const result = await plan()
    await writeStaging(staging, result)
    await finalizeAt(staging, site, anchors, finalizeDeps())
    const pinned = result.policy
    expect(
      (await finalizeAt(staging, site, anchors, finalizeDeps(), pinned)).kind
    ).toBe("already finalized")
    await expect(
      finalizeAt(staging, site, anchors, finalizeDeps(false), pinned)
    ).rejects.toThrow(/does not verify from epoch 0 to it: MISSING_SIGNATURE/u)
  })

  it("shares one lock between finalize runs for different site directories", async () => {
    const staging = await scratch()
    const anchors = await scratch()
    const checkout = await scratch()
    await writeStaging(staging, await plan())
    await writeFile(join(checkout, ".signing.lock"), "1\n")
    for (const site of [await scratch(), await scratch()]) {
      await expect(
        finalizeStaging(
          {
            staging,
            site,
            anchorDir: anchors,
            lockRoot: checkout,
            checker,
            now,
          },
          {
            ...finalizeDeps(),
            loadAnchor: () => loadRoot(),
            loadRoot: () => loadRoot(),
          }
        )
      ).rejects.toThrow(/is running, or one was interrupted/u)
    }
    expect(await readdir(anchors)).toEqual([])
  })

  it("refuses a staged policy signature from a key that does not authorize the epoch", async () => {
    const staging = await scratch()
    const result = await plan()
    await writeStaging(staging, result)
    const stray = join(
      staging,
      "crypto",
      "policy",
      `1.json.${"9".repeat(64)}.sig`
    )
    await writeFile(stray, "not a signer")
    await expect(
      finalizeAt(staging, await scratch(), await scratch(), finalizeDeps())
    ).rejects.toThrow(/does not name it/u)
  })

  it("leaves the pin unchanged when the promoted files do not verify, and finishes on a retry", async () => {
    const staging = await scratch()
    const site = await scratch()
    const anchors = await scratch()
    const result = await plan()
    await writeStaging(staging, result)
    await expect(
      finalizeAt(staging, site, anchors, finalizeDeps(false))
    ).rejects.toThrow(/the pin still names epoch 0/u)
    expect(await readdir(anchors)).toEqual(["1.json"])
    expect(
      (await finalizeAt(staging, site, anchors, finalizeDeps())).kind
    ).toBe("promoted")
    expect(
      JSON.parse(await readFile(join(anchors, "pin.json"), "utf8"))
    ).toEqual({ epoch: 1, sha256: result.policy.sha256 })
  })

  it("evaluates from the epoch 0 root and gates the prospective pin before writing it", async () => {
    const staging = await scratch()
    const result = await plan()
    await writeStaging(staging, result)
    const deps = finalizeDeps()
    const pinnedAtCallback: unknown[] = []
    const anchors = await scratch()
    const previousPin = { epoch: 0, sha256: loadRoot().sha256 }
    await writeFile(join(anchors, "pin.json"), JSON.stringify(previousPin))
    await finalizeAt(
      staging,
      await scratch(),
      anchors,
      deps,
      loadRoot(),
      async (pinned) => {
        pinnedAtCallback.push(
          pinned.sha256,
          JSON.parse(await readFile(join(anchors, "pin.json"), "utf8"))
        )
      }
    )
    expect(deps.anchors).toEqual([loadRoot().sha256])
    expect(deps.gates).toEqual([
      { pinned: result.policy.sha256, root: loadRoot().sha256 },
    ])
    expect(pinnedAtCallback).toEqual([result.policy.sha256, previousPin])
    expect(
      JSON.parse(await readFile(join(anchors, "pin.json"), "utf8"))
    ).toEqual({ epoch: 1, sha256: result.policy.sha256 })
  })

  it.each(["staging", "promoted"] as const)(
    "requires a current statement in the %s release before advancing the pin",
    async (source) => {
      const staging = await scratch()
      const site = await scratch()
      const anchors = await scratch()
      const result = await plan()
      await writeStaging(staging, result)
      const ended = {
        code: "STATEMENT_ENDED",
        severity: "notice",
        subject: "/canary.asc",
        detail: "ended",
      } as const
      const deps = finalizeDeps()
      await expect(
        finalizeAt(staging, site, anchors, {
          async evaluate(input) {
            const value = await deps.evaluate(input)
            return source === "staging"
              ? { ...value, findings: [ended] }
              : value
          },
          async runGate(...args) {
            const value = await deps.runGate(...args)
            return source === "promoted"
              ? { ...value, findings: [ended] }
              : value
          },
        })
      ).rejects.toThrow("STATEMENT_ENDED /canary.asc")
      expect(await readdir(anchors)).not.toContain("pin.json")
      if (source === "staging") expect(await readdir(site)).toEqual([])
    }
  )

  it("does not run the pinned callback when the promoted files fail the gate", async () => {
    const staging = await scratch()
    await writeStaging(staging, await plan())
    const beforePin = vi.fn(() => Promise.resolve())
    await expect(
      finalizeAt(
        staging,
        await scratch(),
        await scratch(),
        finalizeDeps(false),
        loadRoot(),
        beforePin
      )
    ).rejects.toThrow(/the pin still names epoch 0/u)
    expect(beforePin).not.toHaveBeenCalled()
  })

  it.each([
    ["another epoch", 2, undefined],
    ["another policy digest", 1, "f".repeat(64)],
  ])(
    "refuses an evaluation that authenticates %s than the staged one",
    async (_label, epoch, digest) => {
      const staging = await scratch()
      const result = await plan()
      await writeStaging(staging, result)
      const anchors = await scratch()
      await expect(
        finalizeAt(staging, await scratch(), anchors, {
          ...finalizeDeps(),
          evaluate: () =>
            Promise.resolve(
              authenticated(epoch, digest ?? result.policy.sha256)
            ),
        })
      ).rejects.toThrow(/nothing was promoted/u)
      expect(await readdir(anchors)).toEqual([])
    }
  )

  it("refuses a plan that is not the pinned epoch's successor", async () => {
    const staging = await scratch()
    const result = await plan()
    await writeStaging(staging, result)
    const other = { ...result.policy, sha256: "0".repeat(64) }
    await expect(
      finalizeAt(
        staging,
        await scratch(),
        await scratch(),
        finalizeDeps(),
        other
      )
    ).rejects.toThrow(/stale or foreign plan/u)
  })

  it("refuses to run while a renewal, signing or finalize holds the lock", async () => {
    const staging = await scratch()
    const anchors = await scratch()
    const result = await plan()
    await writeStaging(staging, result)
    await writeFile(join(anchors, ".signing.lock"), "")
    await expect(
      finalizeAt(staging, await scratch(), anchors, finalizeDeps())
    ).rejects.toThrow(/is running, or one was interrupted/u)
  })

  it("refuses a validity window that starts in the future or has ended", async () => {
    const base = {
      anchor: loadRoot(),
      identities: [
        { role: "composite" as const, certificate: cert(composite, 31) },
      ],
      phase: "dual" as const,
      checker,
      classicalCertificate: classicalCert,
      now,
    }
    await expect(
      planActivation({
        ...base,
        issued: "2026-12-11T00:00:00Z",
        expires: "2027-06-01T00:00:00Z",
      })
    ).rejects.toThrow(/future/u)
    await expect(
      planActivation({
        ...base,
        issued: "2026-12-01T00:00:00Z",
        expires: "2026-12-09T00:00:00Z",
      })
    ).rejects.toThrow(/already passed/u)
  })

  it("refuses a classical certificate for a different key", async () => {
    const other = encoder.encode(JSON.stringify(ed25519Facts("1".repeat(40))))
    await expect(
      planActivation({
        anchor: loadRoot(),
        identities: [],
        phase: "dual",
        issued: "2026-12-05T00:00:00Z",
        expires: "2027-06-01T00:00:00Z",
        checker,
        classicalCertificate: other,
        now,
      })
    ).rejects.toThrow(/classical certificate is/u)
  })

  it("requires both sidecars when the old signatures cannot authenticate the wrapper", async () => {
    const first = await plan()
    const renewal = await planActivation({
      anchor: first.policy,
      identities: [
        { role: "composite", certificate: cert(composite, 31) },
        { role: "hash-based", certificate: cert(hashBased, 34) },
      ],
      phase: "dual",
      issued: "2026-12-05T00:00:00Z",
      expires: "2027-06-01T00:00:00Z",
      checker,
      classicalCertificate: classicalCert,
      now,
    })
    expect(
      renewal.steps
        .filter((step) => step.input === "/canary.asc")
        .map((step) => step.signer.role)
    ).toEqual(["composite", "hash-based"])
    expect(renewal.steps).toHaveLength(9)
  })

  it("prints quoted re-signing commands that write into the site", async () => {
    const result = await plan()
    const lines = resignCommands(
      result.policy.policy,
      "/srv/it's",
      { incoming: { composite: "/k/c.key", "hash-based": "/k/h.key" } },
      "/w",
      new Map([["/canary.asc", "/w/inputs/0.asc"]]),
      "/canary.asc",
      { lockRoot: "/checkout" }
    )
    const output = `'/srv/it'\\''s/crypto/signatures/canary.asc.${composite}.sig'`
    expect(lines).toContain(
      `{ [ ! -d ${output} ] && mv -- "$pqc_run/0.sig" ${output} && [ -f ${output} ]; } || exit 1`
    )
    expect(lines).toContain(
      `cmp -s '/w/inputs/0.asc' '/srv/it'\\''s/canary.asc' || { echo '/srv/it'\\''s/canary.asc changed after it was verified; nothing was signed' >&2; exit 1; }`
    )
    expect(lines.filter((line) => line.startsWith("sqop sign"))).toHaveLength(2)
    expect(lines.some((line) => line.includes("'/k/h.key'"))).toBe(true)
    expect(lines.at(-1)).toMatch(/^unset pqc_password_/u)
    expect(lines).toContain(
      `trap 'rm -rf -- "$pqc_run" "$pqc_work"; rm -f -- "$pqc_lock"' EXIT`
    )
  })

  it("names the outgoing key for a rotation's policy signature", async () => {
    const first = await plan()
    const incoming = "e".repeat(64)
    const rotation = await planActivation({
      anchor: first.policy,
      identities: [
        { role: "composite", certificate: cert(incoming, 31) },
        { role: "hash-based", certificate: cert(hashBased, 34) },
      ],
      phase: "dual",
      issued: "2026-12-05T00:00:00Z",
      expires: "2027-06-01T00:00:00Z",
      checker,
      classicalCertificate: classicalCert,
      now,
    })
    const commands = signingCommands(
      rotation,
      "/s",
      "/site",
      {
        incoming: { composite: "/k/new", "hash-based": "/k/h" },
        outgoing: { composite: "/k/old" },
      },
      "/w",
      new Map([
        ["/crypto/policy/2.json", "/w/inputs/3.json"],
        ["/canary.asc", "/w/inputs/0.asc"],
        ["/posts.asc", "/w/inputs/1.asc"],
        ["/.well-known/security.txt", "/w/inputs/2.txt"],
      ]),
      first.policy.policy,
      { lockRoot: "/checkout" }
    )
    const policyCommands = commands.filter((c) =>
      c.includes("/w/inputs/3.json'")
    )
    expect(
      policyCommands.some(
        (c) => c.includes("'/k/old'") && c.includes(composite.slice(0, 16))
      )
    ).toBe(true)
    expect(
      policyCommands.some(
        (c) => c.includes("'/k/new'") && c.includes(incoming.slice(0, 16))
      )
    ).toBe(true)
    expect(
      rotation.steps.some(
        (step) => step.output === artifactSignaturePath("/canary.asc", incoming)
      )
    ).toBe(true)
  })

  it("refuses to sign an artifact that does not verify classically", async () => {
    const files = new Map([["/canary.asc", encoder.encode("statement")]])
    const reader = { read: (path: string) => Promise.resolve(files.get(path)) }
    const accepting: Checker = {
      ...checker,
      verifyClearsigned: () =>
        Promise.resolve({
          kind: "valid",
          signers: ["x"],
          hashAlgorithm: 10,
          createdAt: "2026-12-04T00:00:00Z",
        }),
    }
    await expect(
      requireClassicallySigned(["/canary.asc"], reader, classicalCert, checker)
    ).rejects.toThrow(/does not verify against fiona.asc|not a clearsigned/u)
    await expect(
      requireClassicallySigned(["/posts.asc"], reader, classicalCert, accepting)
    ).rejects.toThrow(/missing/u)
    await requireClassicallySigned(
      ["/canary.asc"],
      reader,
      classicalCert,
      accepting
    )
  })

  it.each([undefined, 8, 9])(
    "refuses a classical wrapper digest %s without a profile",
    async (hashAlgorithm) => {
      const reader = {
        read: () => Promise.resolve(encoder.encode("statement")),
      }
      const wrapperChecker: Checker = {
        ...checker,
        verifyClearsigned: () =>
          Promise.resolve({
            kind: "valid",
            signers: ["x"],
            hashAlgorithm,
            createdAt: "2026-12-04T00:00:00Z",
          }),
      }
      await expect(
        requireClassicallySigned(
          ["/canary.asc"],
          reader,
          classicalCert,
          wrapperChecker
        )
      ).rejects.toThrow("unauthorized classical signing subkey or digest")
    }
  )

  it("refuses leftovers from an interrupted run", async () => {
    const result = await plan()
    const staging = await scratch()
    await writeStaging(staging, result)
    const partial = join(staging, `${result.steps[0]?.output ?? ""}.partial`)
    await writeFile(partial, "half")
    await expect(
      finalizeAt(staging, await scratch(), await scratch(), finalizeDeps())
    ).rejects.toThrow(/interrupted run: .*\.partial/u)
    await rm(partial)
    const anchors = await scratch()
    await writeFile(join(anchors, "pin.json.tmp-123"), "{}")
    await expect(
      finalizeAt(staging, await scratch(), anchors, finalizeDeps())
    ).rejects.toThrow(/pin\.json\.tmp-123/u)
    await rm(join(anchors, "pin.json.tmp-123"))
    await writeFile(
      join(anchors, "pin.json.123e4567-e89b-12d3-a456-426614174000.tmp"),
      "{}"
    )
    await expect(
      finalizeAt(staging, await scratch(), anchors, finalizeDeps())
    ).rejects.toThrow(/pin\.json\.123e4567-e89b-12d3-a456-426614174000\.tmp/u)
  })
})

describe("successor inputs and interrupted promotion", () => {
  const primary = "1".repeat(40)
  const signer = "2".repeat(40)
  const profile: ClassicalProfile = {
    curve: "nist-p521",
    keyVersion: 4,
    signingKeys: [signer],
  }
  const key = {
    fingerprint: primary,
    primary: true,
    signing: false,
    certification: true,
    encryption: false,
    version: 4,
    algorithmId: 19,
    curveOid: "2B81040023",
    bindingHash: 10,
    backSignatureHashes: [],
    alive: true,
    revocation: "none",
    expires: null,
  }
  const certificate = encoder.encode(
    JSON.stringify({
      version: 4,
      fingerprint: primary,
      packetKeyCount: 2,
      unknownComponentCount: 0,
      uidBindingHashes: [10],
      keys: [
        key,
        {
          ...key,
          fingerprint: signer,
          primary: false,
          signing: true,
          certification: false,
          backSignatureHashes: [10],
        },
      ],
    })
  )
  const original = encoder.encode("published wrapper")
  const replacement = encoder.encode("reviewed replacement")
  const oldSidecar = encoder.encode("existing sidecar")

  async function rotation(
    verifyDetached: Checker["verifyDetached"],
    absent?: string
  ) {
    const first = await plan()
    const previous = first.policy.policy.identities.find(
      (identity) => identity.role === "classical"
    )
    if (!previous?.certificateSha256)
      throw new Error("expected a pinned predecessor")
    const updated = await planActivation({
      anchor: first.policy,
      identities: [
        { role: "composite", certificate: cert(composite, 31) },
        { role: "hash-based", certificate: cert(hashBased, 34) },
      ],
      classicalCertificate: certificate,
      phase: "dual",
      issued: "2026-12-10T00:00:00Z",
      expires: "2027-06-01T00:00:00Z",
      now,
      checker: { ...checker, verifyDetached },
      rotation: {
        profile,
        correspondence: {
          fingerprint: previous.fingerprint,
          certificate: previous.certificate,
          certificateSha256: previous.certificateSha256,
          encryptionKey: "3".repeat(40),
          algorithm: 18,
        },
        candidateFiles: new Map([
          ["/canary.asc", replacement],
          ["/fiona.asc", certificate],
        ]),
      },
      reader: {
        read: (path) =>
          Promise.resolve(
            path === absent
              ? undefined
              : path.startsWith("/crypto/signatures/")
                ? oldSidecar
                : original
          ),
      },
    })
    return { first, updated }
  }

  it("reuses a sidecar only when it authenticates the proposed bytes under the named signer", async () => {
    const checked: Uint8Array[] = []
    const { updated } = await rotation((role, _cert, wrapper) => {
      checked.push(wrapper)
      return Promise.resolve({
        kind: "valid",
        signers: [role === "composite" ? composite : signer],
      })
    })
    expect(checked).toContain(replacement)
    expect(updated.previousFiles.get("/canary.asc")).toEqual(original)
    expect(
      updated.steps
        .filter((step) => step.input === "/canary.asc")
        .map((step) => step.signer.role)
    ).toEqual(["hash-based"])
    expect(
      updated.previousFiles.get(artifactSignaturePath("/canary.asc", hashBased))
    ).toEqual(oldSidecar)
    expect(
      updated.previousFiles.has(artifactSignaturePath("/canary.asc", composite))
    ).toBe(false)
  })

  it.each(["unavailable", "disagreement"] as const)(
    "halts preparation when sidecar verification returns %s",
    async (kind) => {
      await expect(
        rotation(() =>
          Promise.resolve({
            kind,
            detail: "verifier unavailable or inconsistent",
          })
        )
      ).rejects.toThrow("verifier unavailable or inconsistent")
    }
  )

  it("rejects a missing predecessor instead of treating a replacement as a first publication", async () => {
    await expect(
      rotation(checker.verifyDetached, "/canary.asc")
    ).rejects.toThrow("missing published predecessor /canary.asc")
  })

  it.each([
    { label: "missing", fingerprint: undefined, hash: 10, accepted: false },
    { label: "other", fingerprint: primary, hash: 10, accepted: false },
    { label: "weaker digest", fingerprint: signer, hash: 9, accepted: false },
    {
      label: "P-384 SHA-384",
      fingerprint: signer,
      hash: 9,
      curve: "nist-p384" as const,
      accepted: false,
    },
    { label: "authorised", fingerprint: signer, hash: 10, accepted: true },
  ])(
    "checks the $label wrapper signing subkey or digest before PQ signing",
    async ({ fingerprint, hash, curve = profile.curve, accepted }) => {
      const outcome: Extract<ClearsignedOutcome, { kind: "valid" }> = {
        kind: "valid",
        signers: [primary],
        signingFingerprint: fingerprint,
        hashAlgorithm: hash,
        createdAt: now.toISOString(),
      }
      const run = requireClassicallySigned(
        ["/canary.asc"],
        { read: () => Promise.resolve(replacement) },
        certificate,
        { ...checker, verifyClearsigned: () => Promise.resolve(outcome) },
        { ...profile, curve }
      )
      if (accepted)
        await expect(run).resolves.toEqual(
          new Map([["/canary.asc", replacement]])
        )
      else
        await expect(run).rejects.toThrow(
          "unauthorized classical signing subkey or digest"
        )
    }
  )

  it.each(["changed", "removed"])(
    "preserves a %s published wrapper and the pin during finalize, then resumes after reconciliation",
    async (change) => {
      const { first, updated } = await rotation(checker.verifyDetached)
      const temp = await scratch()
      const staging = join(temp, "staging")
      const site = await scratch()
      const anchors = await scratch()
      await writeStaging(staging, updated)
      const wrapperPath = join(site, "canary.asc")
      const anchorPath = join(anchors, "pin.json")
      const initialPin = JSON.stringify({
        epoch: 1,
        sha256: first.policy.sha256,
      })
      await writeFile(anchorPath, initialPin)
      for (const [path, bytes] of updated.previousFiles) {
        const file = join(site, path)
        await mkdir(dirname(file), { recursive: true })
        await writeFile(file, bytes)
      }
      if (change === "changed")
        await writeFile(wrapperPath, "concurrent renewal")
      else await rm(wrapperPath)
      const deps: FakeDeps = {
        ...finalizeDeps(),
        evaluate: () =>
          Promise.resolve(authenticated(2, updated.policy.sha256)),
      }
      await expect(
        finalizeAt(staging, site, anchors, deps, first.policy)
      ).rejects.toThrow("/canary.asc changed since planning")
      expect(await readFile(anchorPath, "utf8")).toBe(initialPin)
      if (change === "changed")
        expect(await readFile(wrapperPath, "utf8")).toBe("concurrent renewal")
      else
        await expect(readFile(wrapperPath)).rejects.toMatchObject({
          code: "ENOENT",
        })
      await writeFile(wrapperPath, original)
      const result = await finalizeAt(
        staging,
        site,
        anchors,
        deps,
        first.policy
      )
      expect(result.kind).toBe("promoted")
      expect(await readFile(wrapperPath)).toEqual(Buffer.from(replacement))
      expect(JSON.parse(await readFile(anchorPath, "utf8"))).toEqual({
        epoch: 2,
        sha256: updated.policy.sha256,
      })
    }
  )

  it("refuses an expired incoming credential before freezing any plan", async () => {
    const first = await plan()
    await expect(
      planActivation({
        anchor: first.policy,
        identities: [
          {
            role: "composite",
            certificate: cert(composite, 31, "2027-01-01T00:00:00Z"),
          },
        ],
        classicalCertificate: classicalCert,
        checker,
        phase: "dual",
        issued: "2026-12-10T00:00:00Z",
        expires: "2027-06-01T00:00:00Z",
        now,
      })
    ).rejects.toThrow("before the policy's --expires")
  })

  it("detects an anchor change between verification and publishing the pin", async () => {
    const first = await plan()
    const staging = await scratch()
    const anchors = await scratch()
    await writeStaging(staging, first)
    const anchorPath = join(anchors, "pin.json")
    await writeFile(anchorPath, "owner revision")
    const anchor = vi
      .fn()
      .mockReturnValueOnce(loadRoot())
      .mockReturnValue(first.policy)
    await expect(
      finalizeStaging(
        {
          staging,
          site: await scratch(),
          anchorDir: anchors,
          lockRoot: anchors,
          checker,
          now,
        },
        { ...finalizeDeps(), loadAnchor: anchor, loadRoot: () => loadRoot() }
      )
    ).rejects.toThrow("active pin changed")
    expect(await readFile(anchorPath, "utf8")).toBe("owner revision")
  })
})
