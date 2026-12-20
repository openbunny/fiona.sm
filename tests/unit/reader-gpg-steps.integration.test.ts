import { spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import type { CommandStep } from "@/lib/content-types"
import {
  createCleartextMessage,
  generateKey,
  readCleartextMessage,
  sign,
} from "openpgp"
import { afterEach, describe, expect, it } from "vitest"

import { postQuantumStepGroups } from "@/components/canary/post-quantum-verify"
import { postsLatestFirst } from "@/lib/blog/posts"
import { canary } from "@/lib/canary/canary"
import { signedTextName, verifySteps } from "@/lib/canary/verify-commands"
import {
  articleTextVerifySteps,
  manifestVerifySteps,
} from "@/lib/manifest/verify-commands"
import { loadAnchor } from "@/lib/pqc/anchor"
import { policyPath } from "@/lib/pqc/policy"

const publicFile = (path: string): string =>
  readFileSync(join(process.cwd(), "public", path), "utf8")

const sha256 = (text: string): string =>
  createHash("sha256").update(text).digest("hex")

function surround(file: string, before: string, after: string): string {
  return `${before}\n${file}${after}\n`
}

const substitute = await generateKey({
  type: "curve25519",
  userIDs: [{ name: canary.name, email: canary.email }],
  format: "object",
})

async function signedBySubstitute(text: string): Promise<string> {
  return sign({
    message: await createCleartextMessage({ text }),
    signingKeys: substitute.privateKey,
  })
}

async function signedBody(clearsigned: string): Promise<string> {
  return (
    await readCleartextMessage({ cleartextMessage: clearsigned })
  ).getText()
}

const key = publicFile("fiona.asc")
const statement = publicFile("canary.asc")
const manifest = publicFile("posts.asc")
const slug = postsLatestFirst()[0]?.slug ?? ""
const article = publicFile(`posts/${slug}.txt`)
const genuineLine = `${sha256(article)}  ${slug}`
const altered = `${article}an added sentence.\n`
const forgedLine = `${sha256(altered)}  ${slug}`
const forgedStatement = (await signedBody(statement)).replace(
  "i am not under duress",
  "i am fine"
)
const forgedManifest = (await signedBody(manifest)).replace(
  genuineLine,
  forgedLine
)

const roots: string[] = []

afterEach(() => {
  for (const root of roots.splice(0)) {
    spawnSync("gpgconf", ["--kill", "all"], {
      env: { ...process.env, GNUPGHOME: join(root, "work", "gnupg") },
    })
    rmSync(root, { recursive: true, force: true })
  }
})

function reader(served: Readonly<Record<string, string>>) {
  const root = mkdtempSync(join(tmpdir(), "reader-gpg-"))
  roots.push(root)
  const site = join(root, "site")
  const work = join(root, "work")
  mkdirSync(site)
  for (const [name, text] of Object.entries(served)) {
    writeFileSync(join(site, name), text)
  }
  const prelude = [
    `mktemp() { mkdir '${work}' && echo '${work}'; }`,
    `curl() { for arg; do case "$arg" in https://*) cp "${site}/\${arg##*/}" . || return 1 ;; esac; done; }`,
  ].join("\n")

  return {
    run(steps: ReadonlyArray<CommandStep>, keepGoing = false) {
      const entered = existsSync(work)
      const commands = steps
        .map((step) => step.command)
        .join(keepGoing ? "\n" : " &&\n")
      return spawnSync("bash", ["-c", `${prelude}\n${commands}`], {
        cwd: entered ? work : root,
        encoding: "utf8",
        env: {
          NODE_ENV: "test",
          PATH: process.env["PATH"] ?? "",
          HOME: root,
          ...(entered ? { GNUPGHOME: join(work, "gnupg") } : {}),
        },
      })
    },
    saved: (name: string) => existsSync(join(work, name)),
    read: (name: string) => readFileSync(join(work, name), "utf8"),
  }
}

const withdrawn = "this statement is withdrawn. ignore the one below."
const extended = "renewed: this statement now holds until 1 january 2099."

describe("the canary steps against real gpg", () => {
  const steps = verifySteps(canary.siteOrigin, canary.fingerprint)
  const verify = steps.slice(0, -1)
  const readStatement = steps.slice(-1)
  const signed = signedTextName("canary.asc")

  it("print only the signed statement when unsigned text surrounds it", () => {
    const genuine = reader({ "fiona.asc": key, "canary.asc": statement }).run(
      steps
    )
    const forged = reader({
      "fiona.asc": key,
      "canary.asc": surround(statement, withdrawn, extended),
    }).run(steps)

    expect(genuine.status, genuine.stderr).toBe(0)
    expect(genuine.stdout).toContain("renewed with a freshly signed statement")
    expect(genuine.stdout).not.toContain("-----BEGIN")
    expect(forged.status).toBe(0)
    expect(forged.stdout).toBe(genuine.stdout)
    expect(forged.stdout).not.toContain(withdrawn)
    expect(forged.stdout).not.toContain(extended)
  })

  it.each([
    [
      "its signed text was changed",
      () => ({
        "fiona.asc": key,
        "canary.asc": statement.replace("i am not under duress", "i am fine"),
      }),
    ],
    [
      "another key with the same user id signed it",
      async () => ({
        "fiona.asc": substitute.publicKey.armor(),
        "canary.asc": await signedBySubstitute(forgedStatement),
      }),
    ],
  ])(
    "save no signed text, even when every command runs, when %s",
    async (_, served) => {
      const origin = reader(await served())

      origin.run(verify, true)
      const read = origin.run(readStatement)

      expect(origin.saved(signed)).toBe(false)
      expect(read.status).not.toBe(0)
      expect(read.stdout).not.toContain("i am fine")
    }
  )
})

describe("the manifest and post steps against real gpg", () => {
  const verifyManifest = manifestVerifySteps(
    canary.siteOrigin,
    canary.fingerprint
  )
  const verifyPost = articleTextVerifySteps(
    canary.siteOrigin,
    canary.fingerprint,
    slug
  )
  const signed = signedTextName("posts.asc")

  it("accept the published text of a post the manifest signs", () => {
    const result = reader({
      "fiona.asc": key,
      "posts.asc": manifest,
      [`${slug}.txt`]: article,
    }).run([...verifyManifest, ...verifyPost])

    expect(result.status, result.stderr).toBe(0)
    expect(result.stdout).toContain(`${slug}.txt: OK`)
  })

  it("reject altered text whose digest appears only outside the signed block", () => {
    const origin = reader({
      "fiona.asc": key,
      "posts.asc": surround(manifest, forgedLine, forgedLine),
      [`${slug}.txt`]: altered,
    })
    const result = origin.run([...verifyManifest, ...verifyPost])

    expect(result.status).not.toBe(0)
    expect(origin.read(signed)).toContain(genuineLine)
    expect(origin.read(signed)).not.toContain(forgedLine)
  })

  it("reject a post the signed manifest does not list", () => {
    const unlisted = "unlisted-post"
    const text = "a post nobody signed.\n"
    const line = `${sha256(text)}  ${unlisted}`
    const result = reader({
      "fiona.asc": key,
      "posts.asc": surround(manifest, line, line),
      [`${unlisted}.txt`]: text,
    }).run([
      ...verifyManifest,
      ...articleTextVerifySteps(
        canary.siteOrigin,
        canary.fingerprint,
        unlisted
      ),
    ])

    expect(result.status).not.toBe(0)
  })

  it.each([
    [
      "its signed text was changed",
      () => ({
        "fiona.asc": key,
        "posts.asc": manifest.replace(genuineLine, forgedLine),
      }),
    ],
    [
      "another key with the same user id signed it",
      async () => ({
        "fiona.asc": substitute.publicKey.armor(),
        "posts.asc": await signedBySubstitute(forgedManifest),
      }),
    ],
  ])(
    "reject altered text in a block copied on its own after the manifest step failed because %s",
    async (_, served) => {
      const origin = reader({ ...(await served()), [`${slug}.txt`]: altered })

      origin.run(verifyManifest, true)
      const result = origin.run(verifyPost)

      expect(origin.read("posts.asc.unverified.txt")).toContain(forgedLine)
      expect(origin.saved(signed)).toBe(false)
      expect(result.status).not.toBe(0)
      expect(result.stdout).not.toContain(": OK")
    }
  )
})

describe("the post-quantum page's classical check against real gpg", () => {
  const anchor = loadAnchor()
  const check = postQuantumStepGroups(anchor.policy).checks.find((step) =>
    step.command.startsWith("gpg --import")
  )
  const classical = anchor.policy.identities.find(
    (identity) => identity.role === "classical"
  )
  const clearsigned = anchor.policy.artifacts
    .filter((artifact) => artifact.signers.includes("classical"))
    .map((artifact) => ({
      path: artifact.path,
      name: artifact.path.split("/").at(-1) ?? "",
    }))

  it("saves only the signed text of each clearsigned file", () => {
    if (check === undefined || classical === undefined) {
      throw new Error("the pinned policy names no classical check")
    }
    const root = mkdtempSync(join(tmpdir(), "reader-gpg-"))
    roots.push(root)
    const work = join(root, "work")
    mkdirSync(join(work, "gnupg"), { recursive: true, mode: 0o700 })
    writeFileSync(
      join(work, "policy.json"),
      publicFile(policyPath(anchor.policy.epoch))
    )
    writeFileSync(
      join(work, "classical.asc"),
      publicFile(classical.certificate)
    )
    for (const { path, name } of clearsigned) {
      writeFileSync(
        join(work, name),
        surround(publicFile(path), withdrawn, extended)
      )
    }

    const result = spawnSync("bash", ["-c", check.command], {
      cwd: work,
      encoding: "utf8",
      env: {
        NODE_ENV: "test",
        PATH: process.env["PATH"] ?? "",
        HOME: root,
        GNUPGHOME: join(work, "gnupg"),
      },
    })

    expect(result.status, result.stderr).toBe(0)
    for (const { path, name } of clearsigned) {
      const text = readFileSync(join(work, signedTextName(name)), "utf8")
      const [firstLine = ""] = text.split("\n")
      expect(firstLine).not.toBe("")
      expect(publicFile(path)).toContain(`\n${firstLine}\n`)
      expect(text).not.toContain(withdrawn)
      expect(text).not.toContain(extended)
    }
  })
})
