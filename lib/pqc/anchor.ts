import { readFileSync } from "node:fs"
import { join } from "node:path"

import { z } from "zod"

import { type ParsedPolicy, parsePolicy } from "@/lib/pqc/policy"

export const checkoutRoot = process.cwd()

export const anchorDir = join(checkoutRoot, "lib", "pqc", "anchor")

const pinSchema = z.strictObject({
  epoch: z.number().int().min(0),
  sha256: z.string().regex(/^[0-9a-f]{64}$/u),
})

export type AnchorPin = z.infer<typeof pinSchema>

export function readPin(dir = anchorDir): AnchorPin {
  return pinSchema.parse(
    JSON.parse(readFileSync(join(dir, "pin.json"), "utf8"))
  )
}

export function loadAnchor(dir = anchorDir): ParsedPolicy {
  const pin = readPin(dir)
  const anchor = parsePolicy(readFileSync(join(dir, `${pin.epoch}.json`)))
  if (anchor.policy.epoch !== pin.epoch || anchor.sha256 !== pin.sha256) {
    throw new Error(
      `lib/pqc/anchor/${pin.epoch}.json does not match pin.json (${anchor.sha256})`
    )
  }
  return anchor
}

export function loadRoot(dir = anchorDir): ParsedPolicy {
  const root = parsePolicy(readFileSync(join(dir, "0.json")))
  if (root.policy.epoch !== 0)
    throw new Error("lib/pqc/anchor/0.json is not epoch 0")
  return root
}
