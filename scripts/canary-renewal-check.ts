import {
  canaryRenewalCheck,
  canaryRenewalMessage,
  type CanaryRenewalState,
  policyExpiryMessage,
} from "@/lib/canary/renewal-reminder"
import { canaryStatePath } from "@/lib/canary/canary-state"
import { errorMessage } from "@/lib/error-message"
import { parseIsoDate, todayIsoUtc } from "@/lib/iso-date"
import { loadAnchor } from "@/lib/pqc/anchor"

const exitCodes = {
  current: 0,
  approaching: 1,
  expired: 2,
} as const satisfies Record<CanaryRenewalState, number>
const EXIT_CHECK_FAILED = 3
const asOfFlag = "--as-of="

function assertValidIsoDate(label: string, value: string): void {
  try {
    parseIsoDate(value)
  } catch (cause) {
    throw new Error(
      `${label} ("${value}") is not a valid ISO date: ${errorMessage(cause)}`
    )
  }
}

async function renewByFromCanaryModule(): Promise<string> {
  try {
    const { canary } = await import("@/lib/canary/canary")
    return canary.renewBy
  } catch (cause) {
    throw new Error(
      `could not read renewBy from ${canaryStatePath}: ${errorMessage(cause)}. ` +
        "Restore a state file that lib/canary/canary.ts accepts, then rerun."
    )
  }
}

function pinnedPolicyWarning(today: string): string | undefined {
  const { policy } = loadAnchor()
  if (policy.phase === "legacy") return undefined
  return policyExpiryMessage(policy.epoch, policy.expires, today)
}

async function main(): Promise<number> {
  const asOf = process.argv
    .slice(2)
    .find((arg) => arg.startsWith(asOfFlag))
    ?.slice(asOfFlag.length)
  const today = asOf ?? todayIsoUtc()

  let renewBy: string
  try {
    renewBy = await renewByFromCanaryModule()
  } catch (cause) {
    process.stderr.write(`${errorMessage(cause)}\n`)
    return EXIT_CHECK_FAILED
  }

  try {
    assertValidIsoDate("canary.renewBy", renewBy)
    assertValidIsoDate(asOf === undefined ? "today" : "--as-of", today)
  } catch (cause) {
    process.stderr.write(`${errorMessage(cause)}\n`)
    return EXIT_CHECK_FAILED
  }

  const check = canaryRenewalCheck(renewBy, today)
  const message = canaryRenewalMessage(check)
  const stream = check.state === "current" ? process.stdout : process.stderr
  stream.write(`${message}\n`)

  let policyWarning: string | undefined
  try {
    policyWarning = pinnedPolicyWarning(today)
  } catch (cause) {
    process.stderr.write(
      `could not read the pinned post-quantum policy from lib/pqc/anchor: ${errorMessage(cause)}\n`
    )
    return EXIT_CHECK_FAILED
  }
  if (policyWarning !== undefined) {
    process.stderr.write(`${policyWarning}\n`)
    return Math.max(exitCodes[check.state], exitCodes.approaching)
  }
  return exitCodes[check.state]
}

process.exit(await main())
