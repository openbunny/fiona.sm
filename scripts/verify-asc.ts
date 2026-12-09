import { canary } from "@/lib/canary/canary"
import { ascFailures } from "@/lib/canary/asc-gate"
import { anchorDir } from "@/lib/pqc/anchor"

const failures = await ascFailures({ root: process.cwd(), canary, anchorDir })

if (failures.length > 0) {
  for (const failure of failures) {
    process.stderr.write(`${failure}\n`)
  }
  process.exit(1)
}
