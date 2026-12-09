import { readFile } from "node:fs/promises"
import { join } from "node:path"

import { errorMessage } from "@/lib/error-message"
import { collectViolations, violationMessage } from "@/lib/pinned-deps"

const EXIT_PINNED = 0
const EXIT_RANGE_FOUND = 1
const EXIT_CHECK_FAILED = 2

async function readPackageJson(path: string): Promise<unknown> {
  let text: string
  try {
    text = await readFile(path, "utf8")
  } catch (cause) {
    throw new CheckFailed(
      `package.json not found at ${path}: run this from the repository root (${errorMessage(cause)})`
    )
  }

  try {
    return JSON.parse(text)
  } catch (cause) {
    throw new CheckFailed(
      `package.json did not parse as JSON: ${errorMessage(cause)}`
    )
  }
}

class CheckFailed extends Error {}

async function main(): Promise<number> {
  const path = join(process.cwd(), "package.json")

  let manifest: unknown
  try {
    manifest = await readPackageJson(path)
  } catch (cause) {
    process.stderr.write(`${errorMessage(cause)}\n`)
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
