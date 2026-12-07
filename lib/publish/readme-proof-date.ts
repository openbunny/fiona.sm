const sectionStart = "### Check the proof of date"
const sectionEnd =
  "Substitute the height and hash from the statement you fetched."
const hashPattern = /^[0-9a-f]{64}$/

export type ReadmeProofDateInput = {
  readonly moneroBlockHeight: number
  readonly moneroBlockHash: string
}

export function buildReadmeProofDate(input: ReadmeProofDateInput): string {
  if (
    !Number.isInteger(input.moneroBlockHeight) ||
    input.moneroBlockHeight < 0
  ) {
    throw new Error("Monero block height must be a non-negative integer")
  }
  if (!hashPattern.test(input.moneroBlockHash)) {
    throw new Error("Monero block hash must be 64 lowercase hex characters")
  }

  const height = input.moneroBlockHeight
  return `${sectionStart}

The statement's proof-of-date lines name a Monero block and its hash:

\`\`\`text
proof of date: monero block ${height}
${input.moneroBlockHash}
\`\`\`

That block did not exist until it was mined, so the pairing puts a floor under
the signing time: the statement cannot have been written before that block.
Renewals since 7 December 2026 quote the block ten below the chain tip, about
20 minutes deep, so a reorganisation of the newest blocks cannot replace it
after signing; earlier statements quote the tip itself. The number
is that block's own height, not the chain height a daemon reports in its
\`height\` field. Ask any public Monero node whether that height carries that
hash:

\`\`\`bash
curl --fail --max-time 20 -sS https://xmr-node.cakewallet.com:18081/json_rpc \\
  -H 'content-type: application/json' \\
  -d '{"jsonrpc":"2.0","id":"0","method":"get_block_header_by_height","params":{"height":${height}}}'
\`\`\`

In the reply, \`result.block_header.hash\` must equal the hash in the statement,
and \`result.block_header.timestamp\` (Unix seconds, UTC) must fall at or before
the signing instant the statement stamps. A block explorer answers the same
question in a browser: <https://xmrchain.net/block/${height}>.

${sectionEnd}`
}

export function patchReadmeProofDate(source: string, section: string): string {
  const start = source.indexOf(sectionStart)
  if (start === -1) throw new Error("Missing proof-of-date section in README")
  const endStart = source.indexOf(sectionEnd, start)
  if (endStart === -1)
    throw new Error("Unterminated proof-of-date section in README")
  const end = endStart + sectionEnd.length
  return source.slice(0, start) + section + source.slice(end)
}
