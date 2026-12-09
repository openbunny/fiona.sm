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

const EXIT_CURRENT = 0
const EXIT_APPROACHING = 1
const EXIT_EXPIRED = 2
const EXIT_CHECK_FAILED = 3
const asOfFlag = "--as-of="

function exitCodeFor(state: CanaryRenewalState): number {
  if (state === "expired") {
    return EXIT_EXPIRED
  }
  return state === "approaching" ? EXIT_APPROACHING : EXIT_CURRENT
}

function asOfArgument(argv: readonly string[]): string | undefined {
  const arg = argv.find((entry) => entry.startsWith(asOfFlag))
  return arg === undefined ? undefined : arg.slice(asOfFlag.length)
}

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
  const asOf = asOfArgument(process.argv.slice(2))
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
    return Math.max(exitCodeFor(check.state), EXIT_APPROACHING)
  }
  return exitCodeFor(check.state)
}

process.exit(await main())
