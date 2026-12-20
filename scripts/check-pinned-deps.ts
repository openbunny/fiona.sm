import { readFile } from "node:fs/promises"
import { join } from "node:path"

import { errorMessage } from "@/lib/error-message"
import { collectViolations, violationMessage } from "@/lib/pinned-deps"

const EXIT_PINNED = 0
const EXIT_RANGE_FOUND = 1
const EXIT_CHECK_FAILED = 2

function checkFailed(message: string): number {
  process.stderr.write(`${message}\n`)
  return EXIT_CHECK_FAILED
}

async function main(): Promise<number> {
  const path = join(process.cwd(), "package.json")

  let text: string
  try {
    text = await readFile(path, "utf8")
  } catch (cause) {
    return checkFailed(
      `package.json not found at ${path}: run this from the repository root (${errorMessage(cause)})`
    )
  }

  let manifest: unknown
  try {
    manifest = JSON.parse(text)
  } catch (cause) {
    return checkFailed(
      `package.json did not parse as JSON: ${errorMessage(cause)}`
    )
  }

  const { violations, fieldsScanned } = collectViolations(manifest)

  if (fieldsScanned === 0) {
    return checkFailed(
      `package.json declares no dependencies, devDependencies, optionalDependencies, or peerDependencies to check: ${path} — confirm this is the intended package.json before trusting a passing run of this gate`
    )
  }

  for (const violation of violations) {
    process.stderr.write(`${violationMessage(violation)}\n`)
  }
  return violations.length > 0 ? EXIT_RANGE_FOUND : EXIT_PINNED
}

process.exit(await main())
