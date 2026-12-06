const apiUrl = "https://monerospace.org/api/v1"
const blockHeaderUrl = "https://xmr-node.cakewallet.com:18081/json_rpc"

const requestTimeoutMs = 10_000
const retryDelayMs = 250

const blockHashPattern = /^[0-9a-f]{64}$/i

const minimumChainHeight = 3_700_000

export const confirmationDepth = 10
const blockTargetMs = 2 * 60 * 1000
const maximumBlockAgeMs = 60 * 60 * 1000 + confirmationDepth * blockTargetMs

type Block = {
  readonly hash: string
  readonly height: number
  readonly timestamp: number
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

function parseBlock(value: unknown, source: string): Block {
  if (!isRecord(value)) {
    throw new Error(`${source} has no block object`)
  }
  const { hash, height, timestamp } = value
  if (typeof hash !== "string" || !blockHashPattern.test(hash)) {
    throw new Error(`${source} has an invalid hash: ${JSON.stringify(hash)}`)
  }
  if (typeof height !== "number" || !Number.isSafeInteger(height)) {
    throw new Error(
      `${source} has an invalid height: ${JSON.stringify(height)}`
    )
  }
  if (typeof timestamp !== "number" || !Number.isSafeInteger(timestamp)) {
    throw new Error(
      `${source} has an invalid timestamp: ${JSON.stringify(timestamp)}`
    )
  }
  return { hash: hash.toLowerCase(), height, timestamp }
}

export function parseInfo(value: unknown): number {
  const height = isRecord(value) ? value["height"] : undefined
  if (
    typeof height !== "number" ||
    !Number.isSafeInteger(height) ||
    height < minimumChainHeight
  ) {
    throw new Error(
      `monero info response height is not a safe integer >= ${minimumChainHeight}: ${JSON.stringify(height)}`
    )
  }

  return height - 1
}

export function parseBlockList(value: unknown, height: number): Block {
  if (!Array.isArray(value)) {
    throw new Error("monero block list response is not an array")
  }
  const entry: unknown = value.find(
    (candidate) => isRecord(candidate) && candidate["height"] === height
  )
  if (entry === undefined) {
    throw new Error(`monero block list response has no block ${height}`)
  }
  return parseBlock(entry, "monero block list entry")
}

export function parseBlockHeader(value: unknown): Block {
  const result = isRecord(value) ? value["result"] : undefined
  return parseBlock(
    isRecord(result) ? result["block_header"] : undefined,
    "monero block header response"
  )
}

async function requestJson(
  url: string,
  init: RequestInit,
  what: string
): Promise<unknown> {
  const response = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(requestTimeoutMs),
  })
  if (!response.ok) {
    throw new Error(`Failed to fetch ${what} (${response.status})`)
  }
  try {
    return await response.json()
  } catch (cause) {
    throw new Error(`Failed to read ${what}`, { cause })
  }
}

async function requestTipHeight(): Promise<number> {
  return parseInfo(await requestJson(`${apiUrl}/info`, {}, "the chain tip"))
}

async function requestListedBlock(height: number): Promise<Block> {
  return parseBlockList(
    await requestJson(`${apiUrl}/blocks/${height}`, {}, `block ${height}`),
    height
  )
}

async function requestBlockHeader(height: number): Promise<Block> {
  return parseBlockHeader(
    await requestJson(
      blockHeaderUrl,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "0",
          method: "get_block_header_by_height",
          params: { height },
        }),
      },
      `the cross-check of block ${height}`
    )
  )
}

export async function fetchConfirmedBlock(
  signedAt = new Date().toISOString()
): Promise<{
  hash: string
  height: number
}> {
  const signedAtMs = Date.parse(signedAt)
  if (!Number.isFinite(signedAtMs)) {
    throw new Error(
      `Invalid check instant for the Monero recency check: ${JSON.stringify(signedAt)}`
    )
  }

  let tip: number
  try {
    tip = await requestTipHeight()
  } catch {
    await wait(retryDelayMs)
    tip = await requestTipHeight()
  }

  const height = tip - confirmationDepth
  const listed = await requestListedBlock(height)
  const confirmed = await requestBlockHeader(height)
  if (
    confirmed.height !== height ||
    confirmed.hash !== listed.hash ||
    confirmed.timestamp !== listed.timestamp
  ) {
    throw new Error(
      `Independent Monero block cross-check does not match at height ${height}`
    )
  }

  const blockMs = confirmed.timestamp * 1000
  if (blockMs > signedAtMs) {
    throw new Error("Monero block timestamp is after the signing instant")
  }
  if (blockMs < signedAtMs - maximumBlockAgeMs) {
    const ageMinutes = Math.round((signedAtMs - blockMs) / 60_000)
    throw new Error(
      `Monero block ${height} is ${ageMinutes} minutes old: the block endpoint is stale, so it cannot prove when this was signed`
    )
  }
  return { hash: confirmed.hash, height }
}
