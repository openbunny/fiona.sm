import { joinOrigin } from "@/lib/publish/url"

export const securityTxtHref = "/.well-known/security.txt"

export type SecurityTxtInput = {
  readonly email: string
  readonly fingerprint: string
  readonly siteOrigin: string
  readonly publicKeyHref: string
  readonly expires: string
  readonly policyUrl: string
}

export function buildSecurityTxt(input: SecurityTxtInput): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.expires)) {
    throw new Error("Expires must be an ISO date")
  }

  return [
    `Contact: mailto:${input.email}`,
    `Expires: ${input.expires}T23:59:59.000Z`,
    `Encryption: ${joinOrigin(input.siteOrigin, input.publicKeyHref)}`,
    `Encryption: openpgp4fpr:${input.fingerprint.toLowerCase()}`,
    `Policy: ${input.policyUrl}`,
    "Preferred-Languages: en",
    `Canonical: ${joinOrigin(input.siteOrigin, securityTxtHref)}`,
    "",
  ].join("\n")
}

const fieldName = /^[A-Za-z0-9-]+$/u

export function parseSecurityTxtFields(
  text: string
): ReadonlyMap<string, readonly string[]> {
  const fields = new Map<string, string[]>()
  for (const line of text.split(/\r?\n/u)) {
    if (line.trim() === "" || line.startsWith("#")) continue
    const colon = line.indexOf(":")
    const name = line.slice(0, colon)
    const value = line.slice(colon + 1).trim()
    if (colon < 0 || !fieldName.test(name) || value === "") {
      throw new Error(
        `security.txt line ${JSON.stringify(line)} is not a field`
      )
    }
    const key = name.toLowerCase()
    fields.set(key, [...(fields.get(key) ?? []), value])
  }
  return fields
}
