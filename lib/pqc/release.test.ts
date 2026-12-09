import * as timers from "node:timers/promises"

import { describe, expect, it, vi } from "vitest"

import { loadAnchor, loadRoot } from "@/lib/pqc/anchor"
import { sopChecker } from "@/lib/pqc/checker"
import * as policy from "@/lib/pqc/evaluate"
import { awaitRelease, releaseReader, verifyRelease } from "@/lib/pqc/release"

vi.mock("node:timers/promises", { spy: true })

const path = "/crypto/policy/1.json"
const bytes = new TextEncoder().encode("frozen bytes")
const expected = { read: () => Promise.resolve(bytes) }

function ok(content: Uint8Array = bytes, type = "application/json") {
  return new Response(Buffer.from(content), {
    headers: { "content-type": type },
  })
}

describe("published release reads", () => {
  it("restarts the comparison after propagation, checking both representations", async () => {
    const request = vi.fn((_path: string, _accept: string) =>
      Promise.resolve(ok())
    )
    request.mockResolvedValueOnce(new Response(null, { status: 404 }))
    const wait = vi.fn(async () => {})
    const pending = vi.fn(() => true)
    const result = await awaitRelease(
      () => releaseReader(expected, request).read(path),
      wait,
      pending
    )
    expect(result).toEqual(bytes)
    expect(wait).toHaveBeenCalledTimes(1)
    expect(request.mock.calls).toEqual([
      [path, "*/*"],
      [path, "*/*"],
      [path, "text/markdown"],
    ])
  })

  it("reports a pending release and waits ten seconds before restarting", async () => {
    const wait = vi.mocked(timers.setTimeout).mockResolvedValue(undefined)
    const stderr = vi
      .spyOn(process.stderr, "write")
      .mockImplementation(() => true)
    const request = vi.fn(() => Promise.resolve(ok()))
    request.mockResolvedValueOnce(new Response(null, { status: 503 }))
    expect(
      await awaitRelease(() => releaseReader(expected, request).read(path))
    ).toEqual(bytes)
    expect(wait).toHaveBeenCalledWith(10_000)
    expect(stderr).toHaveBeenCalledWith(`${path}: HTTP 503\n`)
  })

  it("rejects a mixed deployment or transformed markdown representation", async () => {
    const request = vi.fn((_path: string, accept: string) =>
      Promise.resolve(
        ok(accept === "text/markdown" ? Uint8Array.of(42) : bytes)
      )
    )
    const wait = vi.fn(async () => {})
    await expect(
      awaitRelease(
        () => releaseReader(expected, request).read(path),
        wait,
        () => true
      )
    ).rejects.toThrow("bytes differ")
    expect(wait).toHaveBeenCalledTimes(3)
  })

  it.each([
    [
      () =>
        new Response(null, {
          status: 403,
          headers: { "cf-mitigated": "challenge" },
        }),
      "edge challenge",
    ],
    [() => new Response(null, { status: 302 }), "HTTP 302"],
    [() => ok(bytes, "text/html"), "content type"],
    [() => ok(bytes.subarray(0, 3)), "truncated"],
  ] as const)("identifies a failed transfer", async (response, reason) => {
    await expect(
      releaseReader(expected, () => Promise.resolve(response())).read(path)
    ).rejects.toThrow(reason)
  })

  it("accepts the binary WKD key in both representations", async () => {
    const reader = releaseReader(expected, () =>
      Promise.resolve(ok(bytes, "application/octet-stream"))
    )
    expect(await reader.read("/.well-known/openpgpkey/hu/key")).toEqual(bytes)
  })

  it("refuses immutable caching on a sidecar reused across renewals", async () => {
    const reader = releaseReader(expected, () =>
      Promise.resolve(
        new Response(bytes, {
          headers: {
            "content-type": "application/pgp-signature",
            "cache-control": "public, max-age=31536000, immutable",
          },
        })
      )
    )
    await expect(
      reader.read("/crypto/signatures/canary.asc.key.sig")
    ).rejects.toThrow("mutable sidecar")
  })

  it("requires the next epoch to be absent in both representations", async () => {
    const absent = { read: () => Promise.resolve(undefined) }
    const reader = releaseReader(absent, (_path, accept) =>
      Promise.resolve(
        accept === "*/*" ? new Response(null, { status: 404 }) : ok()
      )
    )
    await expect(reader.read(path)).rejects.toThrow(
      "unexpected published epoch"
    )
  })
})

describe("release limits and representation headers", () => {
  it.each([
    ["/crypto/keys/abc/hash.asc", "application/pgp-keys"],
    ["/fiona.asc", "application/pgp-keys"],
    ["/.well-known/security.txt", "text/plain"],
  ])(
    "caches a successful comparison of %s under both Accept headers",
    async (file, type) => {
      const request = vi.fn(() => Promise.resolve(ok(bytes, type)))
      const reader = releaseReader(expected, request)
      expect(await reader.read(file)).toEqual(bytes)
      expect(await reader.read(file)).toEqual(bytes)
      expect(reader.count()).toBe(1)
      expect(request).toHaveBeenCalledTimes(2)
    }
  )

  it.each([
    [undefined, false],
    ["max-age=0", false],
    ["max-age=0, must-revalidate, s-maxage=60", false],
    ["max-age=0, must-revalidate, stale-while-revalidate=10", false],
    ["public, max-age=0, must-revalidate", true],
  ] as const)("checks sidecar cache policy %s", async (cache, accepted) => {
    const reader = releaseReader(expected, () => {
      const response = ok(bytes, "application/pgp-signature")
      if (cache !== undefined) response.headers.set("cache-control", cache)
      return Promise.resolve(response)
    })
    const read = reader.read("/crypto/signatures/artifact.sig")
    if (accepted) expect(await read).toEqual(bytes)
    else await expect(read).rejects.toThrow("mutable sidecar")
  })

  it("distinguishes an empty response from an absent path", async () => {
    const reader = releaseReader(expected, () =>
      Promise.resolve(
        new Response(null, {
          headers: { "content-type": "application/json" },
        })
      )
    )
    await expect(reader.read(path)).rejects.toThrow("empty response")
  })

  it("stops before requesting a path beyond the path budget", async () => {
    const request = vi.fn(() =>
      Promise.resolve(new Response(null, { status: 404 }))
    )
    const reader = releaseReader(
      { read: () => Promise.resolve(undefined) },
      request
    )
    for (let i = 0; i < 256; i++) await reader.read(`/crypto/policy/${i}.json`)
    await expect(reader.read("/crypto/policy/256.json")).rejects.toThrow(
      "budget"
    )
    expect(request).toHaveBeenCalledTimes(512)
  })

  it("rejects expected bytes over the budget before a network read", async () => {
    const request = vi.fn(() => Promise.resolve(ok()))
    const reader = releaseReader(
      { read: () => Promise.resolve(new Uint8Array(32 * 1024 * 1024 + 1)) },
      request
    )
    await expect(reader.read(path)).rejects.toThrow("budget")
    expect(request).not.toHaveBeenCalled()
  })
})

describe("release acceptance", () => {
  const root = loadRoot()
  const pin = loadAnchor()
  const input = {
    expected,
    root,
    pin,
    now: new Date(),
    checker: sopChecker(),
    request: () => Promise.resolve(ok(bytes, "application/pgp-keys")),
  }
  const authenticated: policy.Evaluation = {
    status: "authenticated",
    epoch: pin.policy.epoch,
    phase: pin.policy.phase,
    policySha256: pin.sha256,
    policyValidity: "valid",
    localHistory: "first-observation",
    externalWitness: null,
    artifactChecks: {},
    findings: [],
    nextState: undefined,
  }

  it("requires the release certificate before policy evaluation", async () => {
    const evaluate = vi.spyOn(policy, "evaluate")
    await expect(
      verifyRelease({
        ...input,
        expected: { read: () => Promise.resolve(undefined) },
        request: () => Promise.resolve(new Response(null, { status: 404 })),
      })
    ).rejects.toThrow("missing release certificate")
    expect(evaluate).not.toHaveBeenCalled()
  })

  it("returns the independently pinned digest and compared path count", async () => {
    vi.spyOn(policy, "evaluate").mockResolvedValue(authenticated)
    expect(await verifyRelease(input)).toMatchObject({
      status: "authenticated",
      expectedPolicySha256: pin.sha256,
      paths: 1,
    })
  })

  it.each([
    { status: "failed" as const },
    { policySha256: "0".repeat(64) },
    {
      findings: [
        {
          code: "STATEMENT_ENDED" as const,
          severity: "notice" as const,
          subject: "/canary.asc",
          detail: "expired",
        },
      ],
    },
  ])("refuses a failed, mixed, or expired release", async (change) => {
    vi.spyOn(policy, "evaluate").mockResolvedValue({
      ...authenticated,
      ...change,
    })
    await expect(verifyRelease(input)).rejects.toThrow(
      "release verification failed"
    )
  })
})
