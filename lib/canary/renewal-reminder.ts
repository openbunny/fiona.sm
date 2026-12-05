import { daysUntil, formatLongDate, todayIsoUtc } from "@/lib/iso-date"

export const RENEWAL_WARNING_LEAD_DAYS = 7

const POLICY_WARNING_LEAD_DAYS = 60

export function policyExpiryMessage(
  epoch: number,
  expires: string,
  today = todayIsoUtc()
): string | undefined {
  const day = expires.slice(0, 10)
  const remaining = daysUntil(day, today)
  if (remaining > POLICY_WARNING_LEAD_DAYS) return undefined
  return (
    `post-quantum trust policy epoch ${String(epoch)} expires ${formatLongDate(day)} ` +
    `(${String(remaining)} day(s)). Every deploy, a canary renewal included, fails ` +
    `once it has expired. Plan the next epoch as docs/security/PQC_CEREMONY.md describes.`
  )
}

export function releaseAdmits(renewBy: string, today = todayIsoUtc()): boolean {
  return daysUntil(renewBy, today) > RENEWAL_WARNING_LEAD_DAYS
}

const renewalWorkflow =
  "Renew with `bun run canary renew`; while the post-quantum policy is " +
  "active, re-sign by the procedure in docs/security/PQC_CEREMONY.md. " +
  "Then push."

const releaseGateNote =
  `This reminder does not run the release checks: CI refuses a release ` +
  `once ${RENEWAL_WARNING_LEAD_DAYS} or fewer days remain (UTC dates), ` +
  `the same day this reminder starts failing, so renew before then.`

export type CanaryRenewalState = "current" | "approaching" | "expired"

export type CanaryRenewalCheck = {
  readonly state: CanaryRenewalState
  readonly daysRemaining: number
  readonly renewBy: string
}

export function canaryRenewalCheck(
  renewBy: string,
  today = todayIsoUtc()
): CanaryRenewalCheck {
  const daysRemaining = daysUntil(renewBy, today)
  const state: CanaryRenewalState =
    daysRemaining < 0
      ? "expired"
      : daysRemaining <= RENEWAL_WARNING_LEAD_DAYS
        ? "approaching"
        : "current"

  return { state, daysRemaining, renewBy }
}

export function canaryRenewalMessage(check: CanaryRenewalCheck): string {
  const renewByLong = formatLongDate(check.renewBy)

  if (check.state === "expired") {
    const daysPast = Math.abs(check.daysRemaining)
    return (
      `canary renewal EXPIRED: the renew-by date (${renewByLong}) was ` +
      `${daysPast} day(s) ago. The published canary is stale now. ` +
      `Re-sign public/canary.asc with the YubiKey. ${renewalWorkflow}`
    )
  }

  if (check.state === "approaching") {
    return (
      `canary renewal approaching: ${check.daysRemaining} day(s) left ` +
      `until the renew-by date (${renewByLong}). ` +
      `Re-sign public/canary.asc with the YubiKey before that date. ` +
      `Releases are refused until it is renewed. ` +
      `${renewalWorkflow} ${releaseGateNote}`
    )
  }

  return (
    `canary renewal current: ${check.daysRemaining} day(s) until the ` +
    `renew-by date (${renewByLong}). No action needed yet. ${releaseGateNote}`
  )
}
