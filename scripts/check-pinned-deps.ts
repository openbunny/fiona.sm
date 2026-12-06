import { readFile } from "node:fs/promises"
import { join } from "node:path"

const EXIT_PINNED = 0
const EXIT_RANGE_FOUND = 1
const EXIT_CHECK_FAILED = 2

const DEPENDENCY_FIELDS = [
  "dependencies",
  "devDependencies",
  "optionalDependencies",
  "peerDependencies",
] as const

const OVERRIDE_FIELDS = ["overrides", "resolutions"] as const

const semverCore = /^\d+\.\d+\.\d+$/
const identifier = /^[0-9A-Z.-]+$/i
const githubCommitPin =
  /^git\+https:\/\/github\.com\/[0-9A-Za-z-]+\/[\w.-]+#[0-9a-f]{40}$/
const npmAlias = /^npm:[^@]+@[^@]+$/

function messageOf(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause)
}

function isValidIdentifier(value: string): boolean {
  return value.length > 0 && identifier.test(value)
}

function isExactSemver(version: string): boolean {
  const plusIndex = version.indexOf("+")
  const core = plusIndex === -1 ? version : version.slice(0, plusIndex)
  const build = plusIndex === -1 ? undefined : version.slice(plusIndex + 1)

  if (build !== undefined && !isValidIdentifier(build)) {
    return false
  }

  const dashIndex = core.indexOf("-")
  if (dashIndex === -1) {
    return semverCore.test(core)
  }

  const base = core.slice(0, dashIndex)
  const prerelease = core.slice(dashIndex + 1)
  return semverCore.test(base) && isValidIdentifier(prerelease)
}

function aliasedVersion(version: string): string | undefined {
  if (!npmAlias.test(version)) {
    return undefined
  }
  const atIndex = version.lastIndexOf("@")
  return version.slice(atIndex + 1)
}

function isExactPin(version: string): boolean {
  if (isExactSemver(version) || githubCommitPin.test(version)) {
    return true
  }
  const aliased = aliasedVersion(version)
  return aliased !== undefined && isExactSemver(aliased)
}

type Violation = {
  readonly field: string
  readonly name: string
  readonly version: unknown
}

function violationMessage(violation: Violation): string {
  const { field, name, version } = violation
  return (
    `${field} pins ${name} to ${JSON.stringify(version)}, which is neither an exact version ` +
    `nor a git+https://github.com URL pinned to a full commit SHA: ` +
    `it can resolve a different ${name} on every install of the same commit. ` +
    `Replace it with the exact version bun.lock already resolved for ${name} ` +
    `(bun.lock's own entry, or \`bun info ${name} version\`), then run ` +
    `\`bun install --frozen-lockfile\` to confirm nothing moved.`
  )
}

async function readPackageJson(path: string): Promise<Record<string, unknown>> {
  let text: string
  try {
    text = await readFile(path, "utf8")
  } catch (cause) {
    throw new CheckFailed(
      `package.json not found at ${path}: run this from the repository root (${messageOf(cause)})`
    )
  }

  try {
    return JSON.parse(text) as Record<string, unknown>
  } catch (cause) {
    throw new CheckFailed(
      `package.json did not parse as JSON: ${messageOf(cause)}`
    )
  }
}

class CheckFailed extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function* overrideEntries(
  section: Record<string, unknown>,
  parents: readonly string[] = []
): Generator<[string, unknown]> {
  for (const [key, value] of Object.entries(section)) {
    const path = key === "." && parents.length > 0 ? parents : [...parents, key]
    if (isRecord(value)) {
      yield* overrideEntries(value, path)
    } else {
      yield [path.join(" > "), value]
    }
  }
}

function collectViolations(manifest: Record<string, unknown>): {
  violations: Violation[]
  fieldsScanned: number
} {
  const violations: Violation[] = []
  let fieldsScanned = 0

  function check(field: string, entries: Iterable<[string, unknown]>): void {
    for (const [name, version] of entries) {
      if (typeof version !== "string" || !isExactPin(version)) {
        violations.push({ field, name, version })
      }
    }
  }

  for (const field of DEPENDENCY_FIELDS) {
    const section = manifest[field]
    if (isRecord(section) && Object.keys(section).length > 0) {
      fieldsScanned += 1
      check(field, Object.entries(section))
    }
  }

  for (const field of OVERRIDE_FIELDS) {
    const section = manifest[field]
    if (isRecord(section)) {
      check(field, overrideEntries(section))
    }
  }

  return { violations, fieldsScanned }
}

async function main(): Promise<number> {
  const path = join(process.cwd(), "package.json")

  let manifest: Record<string, unknown>
  try {
    manifest = await readPackageJson(path)
  } catch (cause) {
    process.stderr.write(`${messageOf(cause)}\n`)
    return EXIT_CHECK_FAILED
  }

  const { violations, fieldsScanned } = collectViolations(manifest)

  if (fieldsScanned === 0) {
    process.stderr.write(
      `package.json declares no dependencies, devDependencies, optionalDependencies, or peerDependencies to check: ${path} — confirm this is the intended package.json before trusting a passing run of this gate\n`
    )
    return EXIT_CHECK_FAILED
  }

  if (violations.length > 0) {
    for (const violation of violations) {
      process.stderr.write(`${violationMessage(violation)}\n`)
    }
    return EXIT_RANGE_FOUND
  }

  return EXIT_PINNED
}

process.exit(await main())
