import { z } from "zod"

import { statementRenewBy } from "@/lib/canary-statement"
import { errorMessage } from "@/lib/error-message"
import { parseIsoDate, parseLongDate } from "@/lib/iso-date"
import {
  buildManifestText,
  parseManifestEntries,
  parseManifestFingerprint,
} from "@/lib/manifest/manifest-text"
import { asClearsignedBody } from "@/lib/openpgp-armor"
import {
  parseSecurityTxtFields,
  securityTxtHref,
} from "@/lib/publish/security-txt"

export type SubjectIdentity = {
  readonly origin: string
  readonly fingerprint: string
  readonly userIds: readonly string[]
  readonly correspondence?:
    { readonly fingerprint: string; readonly certificate: string } | undefined
}

type SubjectCheck = (cleartext: string, identity: SubjectIdentity) => void

const rfc3339 = z.iso.datetime({ offset: true })
const uriScheme = /^[A-Za-z][A-Za-z0-9+.-]*:/u

function once(text: string, pattern: RegExp, what: string): string {
  const matches = [...text.matchAll(pattern)]
  const value = matches[0]?.[1]
  if (matches.length !== 1 || value === undefined) {
    throw new Error(`${what} appears ${matches.length} times, expected once`)
  }
  return value
}

function certified(userId: string, identity: SubjectIdentity) {
  if (!identity.userIds.includes(userId)) {
    throw new Error(
      `names ${userId}, which the policy's classical certificate does not certify`
    )
  }
}

const canaryStatement: SubjectCheck = (text, identity) => {
  certified(
    once(text, /^i am (.+ <[^<>\s@]+@[^<>\s]+>)\.$/gmu, "an identity line"),
    identity
  )
  once(text, /^(this is a pgp key canary\.)$/gmu, "the canary declaration")
  const asOf = once(
    text,
    /^as of (\d{1,2} [a-z]+ \d{4} \d{2}:\d{2}) utc:$/gmu,
    "an as-of line"
  )
  const [, date = "", hours = "", minutes = ""] =
    /^(.+) (\d{2}):(\d{2})$/u.exec(asOf) ?? []
  parseLongDate(date)
  if (Number(hours) > 23 || Number(minutes) > 59) {
    throw new Error(`as-of time ${hours}:${minutes} is not a time of day`)
  }
  statementRenewBy(text)
}

const postManifest: SubjectCheck = (text, identity) => {
  certified(
    once(text, /^post content manifest for (.+)$/gmu, "a manifest title"),
    identity
  )
  once(text, /^(key fingerprint: .*)$/gmu, "a key fingerprint line")
  const declared = parseManifestFingerprint(text).toLowerCase()
  if (declared !== identity.fingerprint) {
    throw new Error(
      `declares key ${declared}, not the classical identity ${identity.fingerprint}`
    )
  }
  if (
    parseManifestEntries(text).length === 0 &&
    text.replace(/\r?\n$/u, "").replaceAll("\r\n", "\n") !==
      asClearsignedBody(
        buildManifestText({ fingerprint: declared, entries: [] })
      )
  ) {
    throw new Error("lists no posts")
  }
}

const securityTxt: SubjectCheck = (text, identity) => {
  const fields = parseSecurityTxtFields(text)
  const values = (name: string) => fields.get(name) ?? []
  if (values("contact").length === 0) throw new Error("no Contact field")
  for (const contact of values("contact")) {
    if (!uriScheme.test(contact) || !URL.canParse(contact)) {
      throw new Error(`Contact ${contact} is not a URI`)
    }
    if (new URL(contact).protocol === "http:") {
      throw new Error(`Contact ${contact} is a web address without https`)
    }
  }
  const [expires, ...extra] = values("expires")
  if (
    expires === undefined ||
    extra.length > 0 ||
    !rfc3339.safeParse(expires).success
  ) {
    throw new Error("needs exactly one RFC 3339 Expires field")
  }
  parseIsoDate(expires.slice(0, 10))
  const canonical = `${identity.origin}${securityTxtHref}`
  if (!values("canonical").includes(canonical)) {
    throw new Error(`no Canonical field names ${canonical}`)
  }
  const fingerprint =
    identity.correspondence?.fingerprint ?? identity.fingerprint
  const encryption = values("encryption")
  if (!encryption.includes(`openpgp4fpr:${fingerprint}`)) {
    throw new Error(`no Encryption field names openpgp4fpr:${fingerprint}`)
  }
  if (
    identity.correspondence &&
    (encryption.length !== 2 ||
      !encryption.includes(
        `${identity.origin}${identity.correspondence.certificate}`
      ))
  ) {
    throw new Error(
      "Encryption must name the policy's correspondence certificate and its fingerprint"
    )
  }
}

const subjects: ReadonlyMap<string, SubjectCheck> = new Map([
  ["/canary.asc", canaryStatement],
  ["/posts.asc", postManifest],
  [securityTxtHref, securityTxt],
])

export function hasSubjectCheck(path: string): boolean {
  return subjects.has(path)
}

export function subjectProblem(
  path: string,
  cleartext: string,
  identity: SubjectIdentity
): string | undefined {
  const check = subjects.get(path)
  if (!check) return `no subject check exists for ${path}`
  try {
    check(cleartext, identity)
    return undefined
  } catch (error) {
    return errorMessage(error)
  }
}

const endOfDayMs = 24 * 60 * 60 * 1000

export function statedEnd(path: string, cleartext: string): string | undefined {
  if (path === "/canary.asc") return statementRenewBy(cleartext)
  if (path === securityTxtHref) {
    return parseSecurityTxtFields(cleartext).get("expires")?.[0]
  }
  return undefined
}

export function hasEnded(end: string, now: Date): boolean {
  const endsAt = /^\d{4}-\d{2}-\d{2}$/u.test(end)
    ? Date.parse(`${end}T00:00:00Z`) + endOfDayMs
    : Date.parse(end)
  return endsAt <= now.getTime()
}
