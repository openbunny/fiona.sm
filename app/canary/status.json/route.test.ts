import { createHash } from "node:crypto"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { dynamic, GET } from "@/app/canary/status.json/route"
import { canary } from "@/lib/canary/canary"
import { listCanaryArchives } from "@/lib/canary/canary-history"
import { loadAnchor, readPin } from "@/lib/pqc/anchor"

async function status(): Promise<Record<string, unknown>> {
  const response = GET()
  expect(response.headers.get("content-type")).toBe(
    "application/json; charset=utf-8"
  )
  return JSON.parse(await response.text()) as Record<string, unknown>
}

describe("/canary/status.json", () => {
  it("is rendered once, at build time", () => {
    expect(dynamic).toBe("force-static")
  })

  it("has no committed copy under public/ to drift from the route or collide with it", () => {
    expect(existsSync(join(process.cwd(), "public/canary/status.json"))).toBe(
      false
    )
  })

  it("reports the statement, its hash and the renewal deadline", async () => {
    const body = await status()
    const statement = body["statement"] as Record<string, unknown>

    expect(statement["path"]).toBe(canary.statementHref)
    expect(statement["sha256"]).toBe(
      createHash("sha256")
        .update(readFileSync(join(process.cwd(), "public/canary.asc")))
        .digest("hex")
    )
    expect(statement["signedAt"]).toBe(canary.signedAt)
    expect(statement["renewBy"]).toBe(canary.renewBy)
    expect(statement["previousSha256"]).toBe(
      canary.previousStatementHash ?? null
    )
  })

  it("reports the pinned policy epoch, digest and identities", async () => {
    const body = await status()
    const policy = body["policy"] as Record<string, unknown>
    const pin = readPin()

    expect(policy["epoch"]).toBe(pin.epoch)
    expect(policy["sha256"]).toBe(pin.sha256)
    expect(policy["identities"]).toEqual(loadAnchor().policy.identities)
  })

  it("lists every archived statement with its key file", async () => {
    const body = await status()
    const archives = body["archives"] as readonly Record<string, unknown>[]

    expect(archives.map((archive) => archive["path"])).toEqual(
      listCanaryArchives().map((archive) => archive.href)
    )
    for (const archive of archives) {
      expect(
        archive["key"] === null ||
          (typeof archive["key"] === "string" &&
            existsSync(join(process.cwd(), "public", archive["key"])))
      ).toBe(true)
    }
  })

  it("carries no clock, no expired flag and a null verification with caveats", async () => {
    const body = await status()

    expect(body["verification"]).toBeNull()
    expect(body["caveats"]).toHaveLength(4)
    const statement = body["statement"] as Record<string, unknown>
    for (const keys of [Object.keys(body), Object.keys(statement)]) {
      expect(keys).not.toContain("expired")
      expect(keys).not.toContain("current")
      expect(keys).not.toContain("now")
    }
  })

  it("emits identical bytes across calls, so a rebuild of one commit cannot drift", async () => {
    expect(await GET().text()).toBe(await GET().text())
  })
})
