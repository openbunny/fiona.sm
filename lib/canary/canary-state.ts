import { z } from "zod"

import { errorMessage } from "../error-message"

export const canaryStatePath = "lib/canary/canary-state.json"

const fingerprint = z.string().regex(/^[0-9A-F]{40}$/u)
const sha256 = z.string().regex(/^[0-9a-f]{64}$/u)

const canaryStateSchema = z
  .strictObject({
    fingerprint,
    priorFingerprints: z.array(fingerprint).readonly(),
    algorithm: z.string().min(1),
    signedAt: z.iso.datetime({ precision: 0 }),
    renewBy: z.iso.date(),
    previousStatementHash: sha256.optional(),
    moneroBlockHeight: z.number().int().nonnegative(),
    moneroBlockHash: sha256,
  })
  .superRefine((state, context) => {
    if (state.priorFingerprints.includes(state.fingerprint)) {
      context.addIssue({
        code: "custom",
        path: ["priorFingerprints"],
        message: `Rotation is one-way: retired fingerprint ${state.fingerprint} cannot become current again while it appears in priorFingerprints`,
      })
    }
    const duplicates = state.priorFingerprints.filter(
      (entry, index) => state.priorFingerprints.indexOf(entry) !== index
    )
    for (const duplicate of new Set(duplicates)) {
      context.addIssue({
        code: "custom",
        path: ["priorFingerprints"],
        message: `Duplicate prior fingerprint ${duplicate}`,
      })
    }
  })

export type CanaryState = z.infer<typeof canaryStateSchema>

export function parseCanaryState(value: unknown): CanaryState {
  const result = canaryStateSchema.safeParse(value)
  if (result.success) return result.data
  throw new Error(
    `Invalid ${canaryStatePath}: ${z.prettifyError(result.error)}`
  )
}

export function parseCanaryStateText(text: string): CanaryState {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch (error) {
    throw new Error(`Invalid ${canaryStatePath}: ${errorMessage(error)}`, {
      cause: error,
    })
  }
  return parseCanaryState(value)
}

export function serializeCanaryState(state: CanaryState): string {
  const parsed = parseCanaryState(state)
  const text = JSON.stringify(parsed, null, 2)
  const [only, ...rest] = parsed.priorFingerprints
  const prettierStable =
    only !== undefined && rest.length === 0
      ? text.replace(`[\n    "${only}"\n  ]`, `["${only}"]`)
      : text
  return `${prettierStable}\n`
}
