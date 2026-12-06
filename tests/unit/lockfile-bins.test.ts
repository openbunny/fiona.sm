import { readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

const externalTools = new Set(["git", "gpg", "pqc-openpgp", "rsopv", "sqop"])

type LinkedBins = { readonly names: string[]; readonly unlisted: string[] }

function linkedBins(lockText: string): LinkedBins {
  const lock = JSON.parse(lockText.replaceAll(/,(\s*[}\]])/gu, "$1")) as {
    packages: Record<string, unknown[]>
  }
  const names: string[] = []
  const unlisted: string[] = []
  for (const [key, entry] of Object.entries(lock.packages)) {
    const meta = entry.find(
      (part): part is Record<string, unknown> =>
        typeof part === "object" && part !== null && !Array.isArray(part)
    )
    const bin = meta?.["bin"]
    if (typeof bin === "string") {
      names.push(key.slice(key.lastIndexOf("/") + 1))
    } else if (typeof bin === "object" && bin !== null) {
      names.push(...Object.keys(bin))
    }
    if (meta?.["binDir"] !== undefined) unlisted.push(key)
  }
  return { names, unlisted }
}

function shadowing({ names, unlisted }: LinkedBins): string[] {
  return [
    ...names.filter((name) => externalTools.has(name)),
    ...unlisted.map((key) => `${key} (binDir)`),
  ]
}

describe("bun.lock", () => {
  it("links no bin named like a tool resolved from PATH", () => {
    const bins = linkedBins(
      readFileSync(join(process.cwd(), "bun.lock"), "utf8")
    )

    expect(bins.names).toContain("vitest")
    expect(shadowing(bins)).toStrictEqual([])
  })

  it("detects a bin map, a package-named bin and an unlisted bin directory", () => {
    const planted = `{
      "packages": {
        "a": ["a@1.0.0", "", { "bin": { "gpg": "cli.js", "a": "a.js" } }, "sha512-x"],
        "@scope/sqop": ["@scope/sqop@1.0.0", "", { "bin": "cli.js" }, "sha512-x"],
        "b": ["b@1.0.0", "", { "binDir": "bin" }, "sha512-x"],
        "c": ["c@1.0.0", "", {}, "sha512-x"],
      },
    }`

    expect(shadowing(linkedBins(planted))).toStrictEqual([
      "gpg",
      "sqop",
      "b (binDir)",
    ])
  })
})
