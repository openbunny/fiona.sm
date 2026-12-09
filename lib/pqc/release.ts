import { setTimeout as delay } from "node:timers/promises"

import { evaluate } from "@/lib/pqc/evaluate"
import type { ParsedPolicy } from "@/lib/pqc/policy"
import type { Checker, SiteReader } from "@/lib/pqc/verifier-types"

class ReleasePending extends Error {}

function mediaType(path: string): string {
  if (path.startsWith("/.well-known/openpgpkey/hu/"))
    return "application/octet-stream"
  if (path.endsWith(".json")) return "application/json"
  if (path.endsWith(".sig")) return "application/pgp-signature"
  if (path.startsWith("/crypto/keys/") || path === "/fiona.asc") {
    return "application/pgp-keys"
  }
  return "text/plain"
}

async function compareResponse(
  path: string,
  expected: Uint8Array | undefined,
  response: Response
): Promise<void> {
  const reader = response.body?.getReader()
  try {
    if (response.headers.get("cf-mitigated") === "challenge") {
      throw new Error(`${path}: edge challenge (HTTP ${response.status})`)
    }
    if (response.status === 404 && expected === undefined) return
    if (response.status === 404 || response.status === 503) {
      throw new ReleasePending(`${path}: HTTP ${response.status}`)
    }
    if (response.status !== 200) {
      throw new Error(`${path}: unexpected HTTP ${response.status}`)
    }
    if (!expected) throw new Error(`${path}: unexpected published epoch`)
    if (
      response.headers.get("content-type")?.split(";")[0] !== mediaType(path)
    ) {
      throw new Error(`${path}: unexpected content type`)
    }
    if (path.startsWith("/crypto/signatures/")) {
      const cache =
        response.headers
          .get("cache-control")
          ?.toLowerCase()
          .split(/\s*,\s*/u) ?? []
      if (
        !cache.includes("max-age=0") ||
        !cache.includes("must-revalidate") ||
        cache.some((value) => /^(?:immutable|s-maxage=|stale-)/u.test(value))
      ) {
        throw new Error(
          `${path}: mutable sidecar lacks release revalidation policy`
        )
      }
    }
    if (!reader) throw new ReleasePending(`${path}: empty response`)
    let offset = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if (
        !Buffer.from(value).equals(
          expected.subarray(offset, offset + value.length)
        )
      ) {
        throw new ReleasePending(`${path}: bytes differ from this release`)
      }
      offset += value.length
    }
    if (offset !== expected.length) {
      throw new ReleasePending(`${path}: truncated release bytes`)
    }
  } finally {
    await reader?.cancel()
  }
}

type Request = (path: string, accept: string) => Promise<Response>

export function releaseReader(expected: SiteReader, request: Request) {
  const checked = new Map<string, Uint8Array | undefined>()
  let total = 0
  return {
    async read(path: string) {
      if (checked.has(path)) return checked.get(path)
      const bytes = await expected.read(path)
      total += bytes?.length ?? 0
      if (checked.size >= 256 || total > 32 * 1024 * 1024) {
        throw new Error("release exceeds the path or byte budget")
      }
      for (const accept of ["*/*", "text/markdown"]) {
        await compareResponse(path, bytes, await request(path, accept))
      }
      checked.set(path, bytes)
      return bytes
    },
    count: () => checked.size,
  }
}

export async function verifyRelease(input: {
  expected: SiteReader
  root: ParsedPolicy
  pin: ParsedPolicy
  checker: Checker
  now: Date
  request: Request
}) {
  const reader = releaseReader(input.expected, input.request)
  if (!(await reader.read("/fiona.asc")))
    throw new Error("missing release certificate")
  const result = await evaluate({
    anchor: input.root,
    reader,
    checker: input.checker,
    now: input.now,
  })
  if (
    result.status !== "authenticated" ||
    result.policySha256 !== input.pin.sha256 ||
    result.findings.some((finding) => finding.code === "STATEMENT_ENDED")
  ) {
    throw new Error(
      `release verification failed: ${JSON.stringify(result.findings)}`
    )
  }
  return {
    ...result,
    paths: reader.count(),
    expectedPolicySha256: input.pin.sha256,
  }
}

export async function awaitRelease<T>(
  verify: () => Promise<T>,
  wait = () => delay(10_000),
  pending = (reason: string) => process.stderr.write(`${reason}\n`)
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await verify()
    } catch (error) {
      if (!(error instanceof ReleasePending) || attempt >= 4) throw error
      pending(error.message)
      await wait()
    }
  }
}
