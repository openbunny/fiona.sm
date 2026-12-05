import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { anchorDir, checkoutRoot, loadRoot } from "@/lib/pqc/anchor"
import { type ParsedPolicy, parsePolicy } from "@/lib/pqc/policy"

const publishedPolicyDir = join(checkoutRoot, "public", "crypto", "policy")

function readEpoch(epoch: number, anchor: string, published: string) {
  const served = join(published, `${epoch}.json`)
  const pinned = join(anchor, `${epoch}.json`)
  const file = existsSync(served) ? served : pinned
  return parsePolicy(readFileSync(file))
}

export function readPolicyChain(
  through: number,
  dirs: { readonly anchor?: string; readonly published?: string } = {}
): readonly ParsedPolicy[] {
  const anchor = dirs.anchor ?? anchorDir
  const published = dirs.published ?? publishedPolicyDir
  const chain = [loadRoot(anchor)]
  for (let epoch = 1; epoch <= through; epoch += 1) {
    const previous = chain[epoch - 1]
    const next = readEpoch(epoch, anchor, published)
    const predecessor = next.policy.predecessor
    if (
      previous === undefined ||
      next.policy.epoch !== epoch ||
      predecessor?.epoch !== epoch - 1 ||
      predecessor.sha256 !== previous.sha256
    ) {
      throw new Error(
        `policy epoch ${String(epoch)} does not name epoch ${String(epoch - 1)}'s sha-256 as its predecessor`
      )
    }
    chain.push(next)
  }
  return chain
}
