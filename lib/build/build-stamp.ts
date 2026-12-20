import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { executablePath } from "@/lib/executable-path"
import { isMissingFile } from "@/lib/missing-file"

export const buildStampPath = ".next/build-stamp.json"

const stampVersion = 1
const digestPattern = /^[0-9a-f]{64}$/
const staleRemedy =
  "A test that reads a build's output must read the build of the tree it runs in: run `bun run build` (or, in an environment that needs the signed gates, `bun run build:cloudflare`) and re-run the tests. In `bun run check` and in CI the build runs first, so a missing or mismatched stamp is a real failure rather than a reason to skip."

export type BuildStamp = {
  readonly version: number
  readonly digest: string
}

function listedFiles(root: string): string[] {
  const output = execFileSync(
    executablePath("git"),
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      maxBuffer: 64 * 1024 * 1024,
    }
  )

  return [...new Set(output.split("\0"))].filter((path) => path !== "").sort()
}

function readSource(root: string, path: string): Buffer | undefined {
  try {
    return readFileSync(join(root, path))
  } catch (error) {
    if (isMissingFile(error)) return undefined
    throw error
  }
}

export function sourceDigest(root: string): string {
  const hash = createHash("sha256")

  for (const path of listedFiles(root)) {
    const bytes = readSource(root, path)
    hash.update(path).update("\0")
    if (bytes === undefined) {
      hash.update("missing\0")
      continue
    }
    hash.update(`${String(bytes.length)}\0`).update(bytes)
  }

  return hash.digest("hex")
}

export function writeBuildStamp(root: string): BuildStamp {
  const stamp: BuildStamp = {
    version: stampVersion,
    digest: sourceDigest(root),
  }
  writeFileSync(
    join(root, buildStampPath),
    `${JSON.stringify(stamp, null, 2)}\n`
  )
  return stamp
}

export function parseBuildStamp(text: string): BuildStamp {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch (cause) {
    throw new Error(`${buildStampPath} is not JSON: ${text.trim()}`, { cause })
  }

  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${buildStampPath} is not a JSON object`)
  }
  const { version, digest } = value as Record<string, unknown>
  if (version !== stampVersion || typeof digest !== "string") {
    throw new Error(
      `${buildStampPath} is not a version ${String(stampVersion)} build stamp. ${staleRemedy}`
    )
  }
  if (!digestPattern.test(digest)) {
    throw new Error(
      `${buildStampPath} carries ${JSON.stringify(digest)}, not a SHA-256 source digest. ${staleRemedy}`
    )
  }

  return { version: stampVersion, digest }
}

export function readBuildStamp(root: string): BuildStamp | undefined {
  const text = readSource(root, buildStampPath)
  return text === undefined ? undefined : parseBuildStamp(text.toString("utf8"))
}

export function buildStampProblem(
  root: string,
  digestOf: (root: string) => string = sourceDigest
): string | undefined {
  const path = join(root, buildStampPath)
  if (!existsSync(path)) {
    return `${path} does not exist, so no build of this tree left its stamp: this test reads a production build's output, so it has nothing to check without one. ${staleRemedy}`
  }

  const stamp = readBuildStamp(root)
  if (stamp === undefined) {
    return `${path} does not exist, so no build of this tree left its stamp. ${staleRemedy}`
  }

  const current = digestOf(root)
  if (stamp.digest !== current) {
    return `${path} records source digest ${stamp.digest}, but this tree hashes to ${current}: the build in .next and out predates the working tree, so its output would answer for source that is no longer there. ${staleRemedy}`
  }

  return undefined
}
