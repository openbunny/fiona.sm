import { writeFile } from "node:fs/promises"
import { join } from "node:path"

import { fingerprintRows } from "@/lib/canary/fingerprint"
import { type ParsedPolicy, policyPath } from "@/lib/pqc/policy"

export const emailSignatureTextPath = "signature.txt"
export const emailSignatureHtmlPath = "signature.html"

export type SignaturePolicy = {
  readonly epoch: number
  readonly sha256: string
}

export type EmailSignatureInput = {
  readonly fingerprint: string
  readonly siteOrigin: string
  readonly policy?: SignaturePolicy | undefined
}

export async function writeEmailSignatures(
  root: string,
  input: EmailSignatureInput
): Promise<void> {
  await writeFile(
    join(root, emailSignatureTextPath),
    buildEmailSignatureText(input)
  )
  await writeFile(
    join(root, emailSignatureHtmlPath),
    buildEmailSignatureHtml(input)
  )
}

export function signaturePolicy(
  pinned: ParsedPolicy
): SignaturePolicy | undefined {
  if (pinned.policy.phase === "legacy") return undefined
  return { epoch: pinned.policy.epoch, sha256: pinned.sha256 }
}

function assertPolicy(policy: SignaturePolicy): SignaturePolicy {
  if (!Number.isSafeInteger(policy.epoch) || policy.epoch < 0) {
    throw new Error("Policy epoch must be a whole number")
  }
  if (!/^[0-9a-f]{64}$/.test(policy.sha256)) {
    throw new Error("Policy sha256 must be 64 lowercase hex characters")
  }
  return policy
}

const attachmentLine =
  "please find my pgp key attached. other attachments may include signatures for transmitted files."

const canaryLabel = "Key and signed canary: "

const disclaimer =
  "this email contains confidential information. unauthorised disclosure or distribution is prohibited. opinions expressed are for informational purposes only and do not constitute investment, financial, tax, legal, or medical advice."

const proseStyle =
  "font-family: Georgia, 'Times New Roman', Times, serif; font-size: 14px; line-height: 1.5"

const fingerprintStyle =
  "font-family: ui-monospace, SFMono-Regular, Menlo, monospace; white-space: nowrap"

const digestStyle =
  "font-family: ui-monospace, SFMono-Regular, Menlo, monospace; word-break: break-all"

function policyLine(origin: string, policy: SignaturePolicy): string {
  const { epoch, sha256 } = assertPolicy(policy)
  const file = `${origin.replace(/^https:\/\//u, "")}${policyPath(epoch)}`
  return `trust policy, epoch ${String(epoch)} (${file}): sha256 ${sha256}`
}

function assertOrigin(siteOrigin: string): string {
  if (!/^https:\/\/[a-z0-9.-]+$/.test(siteOrigin)) {
    throw new Error("Site origin must be an https origin with no path")
  }

  return siteOrigin
}

export function buildEmailSignatureText(input: EmailSignatureInput): string {
  const rows = fingerprintRows(input.fingerprint)

  return [
    "---",
    "",
    "Please find my PGP key attached. Other attachments may include signatures for transmitted files.",
    `Fingerprint: ${rows.top}  ${rows.bottom}`,
    `${canaryLabel}${assertOrigin(input.siteOrigin)}/canary`,
    ...(input.policy
      ? ["", `Post-quantum ${policyLine(input.siteOrigin, input.policy)}`]
      : []),
    "",
    "This email contains confidential information. Unauthorized disclosure or distribution is prohibited. Opinions expressed are for informational purposes only and do not constitute investment, financial, tax, legal, or medical advice.",
    "",
  ].join("\n")
}

export function buildEmailSignatureHtml(input: EmailSignatureInput): string {
  const rows = fingerprintRows(input.fingerprint)
  const origin = assertOrigin(input.siteOrigin)
  const half = (group: string): string =>
    `<span style="${fingerprintStyle}">${group}</span>`

  return [
    `<div style="${proseStyle}">`,
    `  <p style="margin: 0 0 14px">--</p>`,
    `  <p style="margin: 0 0 3px">${attachmentLine}</p>`,
    `  <p style="margin: 0 0 3px">Fingerprint: ${half(rows.top)}&nbsp; ${half(rows.bottom)}</p>`,
    `  <p style="margin: 0 0 14px">${canaryLabel}<a href="${origin}">${origin}</a></p>`,
    ...(input.policy
      ? [
          `  <p style="margin: 0 0 14px">post-quantum ${policyLine(origin, input.policy).replace(/sha256 ([0-9a-f]{64})$/u, `sha256 <span style="${digestStyle}">$1</span>`)}</p>`,
        ]
      : []),
    `  <p style="margin: 0; font-size: 12px">${disclaimer}</p>`,
    "</div>",
    "",
  ].join("\n")
}
