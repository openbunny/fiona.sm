import { spawnSync } from "node:child_process"
import { existsSync } from "node:fs"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import {
  verifyCommands,
  verifyNote,
  verifySteps,
} from "@/lib/canary/verify-commands"

const fingerprint = "AE1B22CE50A9BF418806DB1D72068EC01B6A2CF8"

describe("verifyCommands", () => {
  it("emits import and verify commands for an https origin", () => {
    expect(verifyCommands("https://fiona.sm", fingerprint)).toEqual([
      'workdir="$(mktemp -d)" && cd "$workdir" && export GNUPGHOME="$workdir/gnupg" && mkdir -m 700 "$GNUPGHOME"',
      "curl -fsS --fail-early -O https://fiona.sm/fiona.asc -O https://fiona.sm/canary.asc",
      "gpg --import fiona.asc",
      `gpg --fingerprint ${fingerprint}`,
      `gpg --assert-signer ${fingerprint} --output canary.asc.unverified.txt --decrypt canary.asc && mv canary.asc.unverified.txt canary.asc.signed.txt`,
      "cat canary.asc.signed.txt",
    ])
  })

  it("rejects a fingerprint that is not 40 hex characters", () => {
    expect(() => verifyCommands("https://fiona.sm", "nope")).toThrow(
      /Invalid fingerprint/
    )
    expect(() =>
      verifyCommands("https://fiona.sm", `${fingerprint};rm -rf /`)
    ).toThrow(/Invalid fingerprint/)
  })

  it("rejects a non-https origin", () => {
    expect(() => verifyCommands("http://fiona.sm", fingerprint)).toThrow(
      /Invalid origin/
    )
  })

  it("rejects an origin with a path", () => {
    expect(() =>
      verifyCommands("https://fiona.sm/canary", fingerprint)
    ).toThrow(/Invalid origin/)
  })
})

describe("verifyNote", () => {
  it("says what the commands do not prove", () => {
    expect(verifyNote).toMatch(/only prove/)
    expect(verifyNote).toMatch(/signed by the key this page publishes/)
  })

  it("names an out-of-band source for the fingerprint", () => {
    expect(verifyNote).toMatch(/keys\.openpgp\.org/)
  })

  it("points at the keyoxide profile that resolves off this origin", () => {
    expect(verifyNote).toMatch(/keyoxide\.org\/hkp\/mail@fiona\.sm/)
  })

  it("never offers a same-origin source as an independent one", () => {
    expect(verifyNote).not.toMatch(/keyoxide\.org\/mail@fiona\.sm/)
    expect(verifyNote).toMatch(/web key directory at this domain is this site/)
  })

  it("warns that the not-certified message is expected", () => {
    expect(verifyNote).toMatch(/not certified with a trusted signature/)
  })

  it("names the gnupg version that understands --assert-signer", () => {
    expect(verifyNote).toMatch(/gnupg 2\.4\.1 or later/)
  })
})

describe("verifySteps", () => {
  it("pairs every verify command with the sentence that explains it", () => {
    const steps = verifySteps("https://fiona.sm", fingerprint)

    expect(steps.map((step) => step.command)).toEqual(
      verifyCommands("https://fiona.sm", fingerprint)
    )
    expect(steps.at(-2)?.comment).toContain(
      "good signature by exactly this key"
    )
    expect(steps.every((step) => step.comment.endsWith("."))).toBe(true)
  })

  it("has the reader read the statement and its renew-by date only from the signed text", () => {
    const [decrypt, read] = verifySteps("https://fiona.sm", fingerprint).slice(
      -2
    )

    expect(decrypt?.comment).toContain("read only that file")
    expect(read?.command).toBe("cat canary.asc.signed.txt")
    expect(read?.comment).toContain("renew-by date")
    expect(read?.comment).toContain("your own clock")
  })
})

describe("the copied verification sequence", () => {
  async function stubs(failMktemp: boolean) {
    const root = await mkdtemp(join(tmpdir(), "verify-commands-"))
    const log = join(root, "calls")
    const workdir = join(root, "workdir")
    const prelude = [
      `curl() { echo "curl $PWD" >> '${log}'; }`,
      `gpg() { echo "gpg $PWD" >> '${log}'; }`,
      `mv() { echo "mv $PWD" >> '${log}'; }`,
      `cat() { echo "cat $PWD" >> '${log}'; }`,
      failMktemp
        ? "mktemp() { return 1; }"
        : `mktemp() { /bin/mkdir '${workdir}' && echo '${workdir}'; }`,
    ].join("\n")
    return { root, log, workdir, prelude }
  }

  function copyAll(): string {
    return verifySteps("https://fiona.sm", fingerprint)
      .map((step) => step.command)
      .join(" &&\n")
  }

  function run(shell: string, f: Awaited<ReturnType<typeof stubs>>) {
    return spawnSync(shell, ["-c", `${f.prelude}\n${copyAll()}`], {
      cwd: f.root,
      env: { NODE_ENV: "test", PATH: "/usr/bin:/bin", HOME: f.root },
      encoding: "utf8",
    })
  }

  it.each(["/bin/bash", "/bin/zsh"].filter((shell) => existsSync(shell)))(
    "stops in %s before any download when mktemp fails",
    async (shell) => {
      const f = await stubs(true)
      try {
        const result = run(shell, f)
        expect(result.error).toBeUndefined()
        expect(result.status).toBe(1)
        await expect(readFile(f.log, "utf8")).rejects.toThrow(/ENOENT/u)
      } finally {
        await rm(f.root, { recursive: true, force: true })
      }
    }
  )

  it.skipIf(!existsSync("/bin/zsh"))(
    "runs the zsh case on a host that has zsh",
    () => {
      expect(existsSync("/bin/zsh")).toBe(true)
    }
  )

  it("runs every download and check inside the new directory", async () => {
    const f = await stubs(false)
    const result = run("/bin/bash", f)
    expect(result.status, result.stderr).toBe(0)
    const calls = (await readFile(f.log, "utf8")).trim().split("\n")
    expect(calls).toEqual([
      `curl ${f.workdir}`,
      `gpg ${f.workdir}`,
      `gpg ${f.workdir}`,
      `gpg ${f.workdir}`,
      `mv ${f.workdir}`,
      `cat ${f.workdir}`,
    ])
    await rm(f.root, { recursive: true, force: true })
  })
})
