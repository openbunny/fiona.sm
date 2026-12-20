import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { anchorDir, checkoutRoot, loadRoot, readPin } from "@/lib/pqc/anchor"
import { type ParsedPolicy, parsePolicy, succeeds } from "@/lib/pqc/policy"

const publishedPolicyDir = join(checkoutRoot, "public", "crypto", "policy")

function readEpoch(epoch: number, anchor: string, published: string) {
  const served = join(published, `${epoch}.json`)
  const pinned = join(anchor, `${epoch}.json`)
  const file = existsSync(served) ? served : pinned
  const parsed = parsePolicy(readFileSync(file))
  const pinFile = join(anchor, "pin.json")
  if (existsSync(pinFile)) {
    const pin = readPin(anchor)
    if (epoch === pin.epoch && parsed.sha256 !== pin.sha256) {
      throw new Error(
        `published policy epoch ${String(epoch)} has sha-256 ${parsed.sha256}, but lib/pqc/anchor/pin.json pins ${pin.sha256}: the published policy has been replaced under its pin`
      )
    }
  }
  return parsed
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
    if (
      previous === undefined ||
      next.policy.epoch !== epoch ||
      !succeeds(next, previous)
    ) {
      throw new Error(
        `policy epoch ${String(epoch)} does not name epoch ${String(epoch - 1)}'s sha-256 as its predecessor`
      )
    }
    chain.push(next)
  }
  return chain
}
