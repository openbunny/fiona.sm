import { readFile, rename, writeFile } from "node:fs/promises"

import { z } from "zod"

import type { VerifierState } from "@/lib/pqc/evaluate"
import { identityRoles } from "@/lib/pqc/policy"

const hex64 = z.string().regex(/^[0-9a-f]{64}$/u)

const stateSchema = z.strictObject({
  version: z.literal(1),
  epoch: z.number().int().min(0),
  policySha256: hex64,
  artifacts: z.record(
    z.string(),
    z.strictObject({
      sha256: hex64,
      signedAt: z.partialRecord(
        z.enum(identityRoles),
        z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/u)
      ),
    })
  ),
})

export async function readState(
  path: string
): Promise<VerifierState | undefined> {
  let text: string
  try {
    text = await readFile(path, "utf8")
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined
    throw error
  }
  return stateSchema.parse(JSON.parse(text))
}

export async function writeState(
  path: string,
  state: VerifierState
): Promise<void> {
  const temporary = `${path}.tmp-${process.pid}`
  await writeFile(temporary, `${JSON.stringify(state, null, 2)}\n`, {
    mode: 0o600,
    flag: "wx",
  })
  await rename(temporary, path)
}
