import type { CommandStep } from "@/lib/content-types"

const node = "https://xmr-node.cakewallet.com:18081/json_rpc"

export function formatBlockHeight(height: number): string {
  return `#${height.toLocaleString("en-GB")}`
}

export function proofOfDateCommands(height: number): ReadonlyArray<string> {
  if (!Number.isInteger(height) || height <= 0) {
    throw new Error(`Invalid block height: ${String(height)}`)
  }

  const body = `{"jsonrpc":"2.0","id":"0","method":"get_block_header_by_height","params":{"height":${String(height)}}}`

  return [
    `curl --fail --max-time 20 -sS ${node} \\\n  -H 'content-type: application/json' \\\n  -d '${body}'`,
  ]
}

export function proofOfDateSteps(height: number): ReadonlyArray<CommandStep> {
  return proofOfDateCommands(height).map((command) => ({
    command,
    comment: `Ask a public Monero node for the header of block ${height.toLocaleString("en-GB")}. Its block_header.hash must equal the hash above, and its block_header.timestamp (Unix seconds, UTC) must fall at or before the signing time. https://xmrchain.net/block/${String(height)} answers from a second source.`,
  }))
}
