import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"

import { describe, expect, it } from "vitest"

const documented = execFileSync("git", ["ls-files", "*.md"], {
  encoding: "utf8",
})
  .split("\n")
  .filter((path) => path !== "")

const packageScripts = new Set(
  Object.keys(
    (
      JSON.parse(readFileSync("package.json", "utf8")) as {
        scripts: Record<string, string>
      }
    ).scripts
  )
)

function justRecipes(): Set<string> {
  const names = new Set<string>()
  for (const line of readFileSync("justfile", "utf8").split("\n")) {
    if (!/^[a-z][^:\n]*:(?!=)/u.test(line)) continue
    const name = /^[a-z][a-z0-9-]*/u.exec(line)?.[0]
    if (name !== undefined) names.add(name)
  }
  return names
}

const recipes = justRecipes()

function mentioned(pattern: RegExp): string[] {
  return documented.flatMap((doc) =>
    [...readFileSync(doc, "utf8").matchAll(pattern)].map(
      (match) => match[1] ?? ""
    )
  )
}

describe("commands named in the documentation", () => {
  it("every `bun run <script>` names a package.json script", () => {
    const unknown = mentioned(/`bun run ([a-z0-9:_-]+)/gu).filter(
      (script) => !packageScripts.has(script)
    )

    expect(unknown).toEqual([])
  })

  it("every `just <recipe>` names a justfile recipe", () => {
    const unknown = mentioned(/`just ([a-z][a-z0-9-]*)/gu).filter(
      (recipe) => !recipes.has(recipe)
    )

    expect(unknown).toEqual([])
  })

  it("reads enough commands for the check to mean something", () => {
    expect(mentioned(/`bun run ([a-z0-9:_-]+)/gu).length).toBeGreaterThan(10)
    expect(mentioned(/`just ([a-z][a-z0-9-]*)/gu).length).toBeGreaterThan(3)
    expect(recipes.size).toBeGreaterThan(10)
  })
})
