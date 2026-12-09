import { afterEach, describe, expect, it, vi } from "vitest"

import {
  confirmationDepth,
  fetchConfirmedBlock,
  parseBlockHeader,
  parseBlockList,
  parseInfo,
} from "@/lib/renew/monero"

const infoUrl = "https://monerospace.org/api/v1/info"
const nodeUrl = "https://xmr-node.cakewallet.com:18081/json_rpc"

const chainHeight = 3_747_943
const tipHeight = chainHeight - 1
const quotedHeight = tipHeight - confirmationDepth
const quotedHash =
  "55e6d6a1c45bdcd1926b3253150b236d11e25bab4bc67b9fac18bc9ca04db2a8"
const blocksUrl = `https://monerospace.org/api/v1/blocks/${quotedHeight}`

const checkedAt = "2026-08-26T12:00:00.000Z"
const checkedAtSeconds = Date.parse(checkedAt) / 1000
const twentyMinutesSeconds = 20 * 60
const windowSeconds = 80 * 60

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  })
}

function infoResponse(): Response {
  return json({ height: chainHeight, top_block_hash: "f".repeat(64) })
}

const minedAt = checkedAtSeconds - twentyMinutesSeconds

function listResponse(hash = quotedHash, timestamp = minedAt): Response {
  return json([
    { height: quotedHeight, hash, timestamp },
    { height: quotedHeight - 1, hash: "e".repeat(64), timestamp: 0 },
  ])
}

function headerResponse(hash = quotedHash, timestamp = minedAt): Response {
  return json({
    result: { block_header: { hash, height: quotedHeight, timestamp } },
  })
}

type Responses = {
  readonly timestamp?: number
  readonly info?: () => Response | Promise<Response>
  readonly list?: () => Response
  readonly header?: () => Response
}

type Fetch = (input: string | URL, init?: RequestInit) => Promise<Response>

function chainFetch(responses: Responses = {}) {
  return vi.fn<Fetch>(async (input) => {
    const url = String(input)
    if (url === infoUrl) return (responses.info ?? infoResponse)()
    const { timestamp } = responses
    if (url === blocksUrl) {
      return responses.list?.() ?? listResponse(quotedHash, timestamp)
    }
    if (url === nodeUrl) {
      return responses.header?.() ?? headerResponse(quotedHash, timestamp)
    }
    throw new Error(`unexpected request to ${url}`)
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("parseInfo", () => {
  it("returns the top block's height, one below the chain height", () => {
    expect(parseInfo({ height: 3_800_000 })).toBe(3_799_999)
  })

  it.each([
    ["missing", undefined],
    ["below the plausible chain floor", 3_699_999],
    ["negative", -1],
    ["fractional", 3_747_943.5],
    ["outside the safe integer range", Number.MAX_SAFE_INTEGER + 2],
    ["infinite", Number.POSITIVE_INFINITY],
  ])("rejects a height that is %s", (_label, height) => {
    expect(() => parseInfo({ height })).toThrow(/height/)
  })

  it("rejects a response that is not an object", () => {
    expect(() => parseInfo([chainHeight])).toThrow(/height/)
  })
})

describe("parseBlockList", () => {
  it("picks the requested height out of the list and lowercases its hash", () => {
    expect(
      parseBlockList(
        [
          { height: quotedHeight + 1, hash: "a".repeat(64), timestamp: 2 },
          {
            height: quotedHeight,
            hash: quotedHash.toUpperCase(),
            timestamp: 1,
          },
        ],
        quotedHeight
      )
    ).toEqual({ hash: quotedHash, height: quotedHeight, timestamp: 1 })
  })

  it("rejects a list without the requested height", () => {
    expect(() =>
      parseBlockList(
        [{ height: quotedHeight - 1, hash: quotedHash, timestamp: 1 }],
        quotedHeight
      )
    ).toThrow(`has no block ${quotedHeight}`)
  })

  it("rejects a response that is not a list", () => {
    expect(() => parseBlockList({}, quotedHeight)).toThrow(/not an array/)
  })

  it.each(["abc", `${quotedHash}aa`, "g".repeat(64)])(
    "rejects the hash %s",
    (hash) => {
      expect(() =>
        parseBlockList(
          [{ height: quotedHeight, hash, timestamp: 1 }],
          quotedHeight
        )
      ).toThrow(/invalid hash/)
    }
  )
})

describe("parseBlockHeader", () => {
  it("parses the independently returned height, hash, and timestamp", () => {
    expect(
      parseBlockHeader({
        result: {
          block_header: {
            hash: quotedHash.toUpperCase(),
            height: quotedHeight,
            timestamp: 1_756_147_200,
          },
        },
      })
    ).toEqual({
      hash: quotedHash,
      height: quotedHeight,
      timestamp: 1_756_147_200,
    })
  })

  it("rejects a response with no block header", () => {
    expect(() => parseBlockHeader({ result: {} })).toThrow(/no block object/)
    expect(() => parseBlockHeader({})).toThrow(/no block object/)
  })

  it("rejects a fractional timestamp", () => {
    expect(() =>
      parseBlockHeader({
        result: {
          block_header: {
            hash: quotedHash,
            height: quotedHeight,
            timestamp: 1.5,
          },
        },
      })
    ).toThrow(/invalid timestamp/)
  })
})

describe("fetchConfirmedBlock", () => {
  it("quotes the block ten below the tip, asking both hosts for that height", async () => {
    const fetchMock = chainFetch()
    vi.stubGlobal("fetch", fetchMock)

    await expect(fetchConfirmedBlock(checkedAt)).resolves.toEqual({
      hash: quotedHash,
      height: quotedHeight,
    })
    expect(confirmationDepth).toBe(10)
    expect(fetchMock.mock.calls.map(([input]) => String(input))).toEqual([
      infoUrl,
      blocksUrl,
      nodeUrl,
    ])
    const body = fetchMock.mock.calls[2]?.[1]?.body
    if (typeof body !== "string") throw new Error("header request has no body")
    expect(JSON.parse(body)).toMatchObject({
      method: "get_block_header_by_height",
      params: { height: quotedHeight },
    })
    for (const [, init] of fetchMock.mock.calls) {
      expect(init?.signal).toBeInstanceOf(AbortSignal)
    }
  })

  it("retries the tip once when the request is rejected", async () => {
    let attempts = 0
    const fetchMock = chainFetch({
      info: () => {
        attempts += 1
        if (attempts === 1) throw new Error("network down")
        return infoResponse()
      },
    })
    vi.stubGlobal("fetch", fetchMock)

    await expect(fetchConfirmedBlock(checkedAt)).resolves.toEqual({
      hash: quotedHash,
      height: quotedHeight,
    })
    expect(fetchMock).toHaveBeenCalledTimes(4)
  })

  it("gives up after one retry", async () => {
    const fetchMock = vi.fn(() => Promise.reject(new Error("network down")))
    vi.stubGlobal("fetch", fetchMock)

    await expect(fetchConfirmedBlock(checkedAt)).rejects.toThrow(/network down/)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it("reports an unreadable body instead of a bare syntax error", async () => {
    vi.stubGlobal(
      "fetch",
      chainFetch({
        info: () =>
          new Response("<html>maintenance</html>", {
            status: 200,
            headers: { "content-type": "text/html" },
          }),
      })
    )

    await expect(fetchConfirmedBlock(checkedAt)).rejects.toThrow(
      "Failed to read the chain tip"
    )
  })

  it("names the status of a failed request", async () => {
    vi.stubGlobal(
      "fetch",
      chainFetch({ header: () => new Response(null, { status: 503 }) })
    )

    await expect(fetchConfirmedBlock(checkedAt)).rejects.toThrow(
      `Failed to fetch the cross-check of block ${quotedHeight} (503)`
    )
  })

  it("rejects a hash the independent node does not confirm", async () => {
    vi.stubGlobal(
      "fetch",
      chainFetch({ header: () => headerResponse("a".repeat(64)) })
    )

    await expect(fetchConfirmedBlock(checkedAt)).rejects.toThrow(
      /does not match/
    )
  })

  it("rejects a hash the block list does not confirm", async () => {
    vi.stubGlobal(
      "fetch",
      chainFetch({ list: () => listResponse("a".repeat(64)) })
    )

    await expect(fetchConfirmedBlock(checkedAt)).rejects.toThrow(
      /does not match/
    )
  })

  it("rejects a block whose two sources disagree on its timestamp", async () => {
    vi.stubGlobal(
      "fetch",
      chainFetch({ list: () => listResponse(quotedHash, minedAt - 1) })
    )

    await expect(fetchConfirmedBlock(checkedAt)).rejects.toThrow(
      /does not match/
    )
  })

  it("accepts a block mined at the signing instant", async () => {
    vi.stubGlobal("fetch", chainFetch({ timestamp: checkedAtSeconds }))

    await expect(fetchConfirmedBlock(checkedAt)).resolves.toEqual({
      hash: quotedHash,
      height: quotedHeight,
    })
  })

  it("rejects a block mined after the signing instant", async () => {
    vi.stubGlobal("fetch", chainFetch({ timestamp: checkedAtSeconds + 1 }))

    await expect(fetchConfirmedBlock(checkedAt)).rejects.toThrow(
      /after the signing instant/
    )
  })

  it("accepts a block at the far edge of the window, an hour plus the depth", async () => {
    vi.stubGlobal(
      "fetch",
      chainFetch({ timestamp: checkedAtSeconds - windowSeconds })
    )

    await expect(fetchConfirmedBlock(checkedAt)).resolves.toEqual({
      hash: quotedHash,
      height: quotedHeight,
    })
  })

  it("rejects a block one second older than the window", async () => {
    vi.stubGlobal(
      "fetch",
      chainFetch({ timestamp: checkedAtSeconds - windowSeconds - 1 })
    )

    await expect(fetchConfirmedBlock(checkedAt)).rejects.toThrow(/stale/)
  })

  it("rejects a correctly paired block that is a day old", async () => {
    vi.stubGlobal("fetch", chainFetch({ timestamp: checkedAtSeconds - 86_400 }))

    await expect(fetchConfirmedBlock(checkedAt)).rejects.toThrow(
      `Monero block ${quotedHeight} is 1440 minutes old: the block endpoint is stale`
    )
  })

  it("rejects a check instant it cannot parse before any request", async () => {
    const fetchMock = chainFetch()
    vi.stubGlobal("fetch", fetchMock)

    await expect(fetchConfirmedBlock("not an instant")).rejects.toThrow(
      /Invalid check instant/
    )
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
