import { readFileSync } from "node:fs"
import { join } from "node:path"

import { z } from "zod"

import { type ParsedPolicy, hex64, parsePolicy } from "@/lib/pqc/policy"

export const checkoutRoot = process.cwd()

export const anchorDir = join(checkoutRoot, "lib", "pqc", "anchor")

const pinSchema = z.strictObject({
  epoch: z.number().int().min(0),
  sha256: hex64,
})

export type AnchorPin = z.infer<typeof pinSchema>

export function parsePin(text: string): AnchorPin {
  return pinSchema.parse(JSON.parse(text))
}

export function readPin(dir = anchorDir): AnchorPin {
  return parsePin(readFileSync(join(dir, "pin.json"), "utf8"))
}

export function loadAnchor(dir = anchorDir): ParsedPolicy {
  const pin = readPin(dir)
  const file = join(dir, `${pin.epoch}.json`)
  const anchor = parsePolicy(readFileSync(file))
  if (anchor.policy.epoch !== pin.epoch || anchor.sha256 !== pin.sha256) {
    throw new Error(`${file} does not match pin.json (${anchor.sha256})`)
  }
  return anchor
}

export function loadRoot(dir = anchorDir): ParsedPolicy {
  const file = join(dir, "0.json")
  const root = parsePolicy(readFileSync(file))
  if (root.policy.epoch !== 0) throw new Error(`${file} is not epoch 0`)
  return root
}
