import { readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import {
  clearsignedCleartext,
  primaryUserIdFromPublicKey,
} from "@/lib/openpgp-armor"
import { loadAnchor } from "@/lib/pqc/anchor"
import {
  type SubjectIdentity,
  hasEnded,
  hasSubjectCheck,
  statedEnd,
  subjectProblem,
} from "@/lib/pqc/artifact-subject"

const publicKey = readFileSync(join("public", "fiona.asc"), "utf8")
const classical = loadAnchor().policy.identities.find(
  (identity) => identity.role === "classical"
)
const identity: SubjectIdentity = {
  origin: loadAnchor().policy.origin,
  fingerprint: classical?.fingerprint ?? "",
  userIds: [await primaryUserIdFromPublicKey(publicKey)],
}

const published = Object.fromEntries(
  await Promise.all(
    ["/canary.asc", "/posts.asc", "/.well-known/security.txt"].map(
      async (path) =>
        [
          path,
          await clearsignedCleartext(
            readFileSync(join("public", path), "utf8")
          ),
        ] as const
    )
  )
)

function text(path: string): string {
  const value = published[path]
  if (value === undefined) throw new Error(`no published ${path}`)
  return value
}

describe("subjectProblem on the published artifacts", () => {
  it.each(Object.keys(published))("accepts the published %s", (path) => {
    expect(subjectProblem(path, text(path), identity)).toBeUndefined()
  })

  it.each(
    Object.keys(published).flatMap((served) =>
      Object.keys(published)
        .filter((other) => other !== served)
        .map((other) => [other, served] as const)
    )
  )("refuses the published %s served at %s", (source, path) => {
    expect(subjectProblem(path, text(source), identity)).toBeDefined()
  })

  it("refuses a published artifact under another origin or key", () => {
    expect(
      subjectProblem(
        "/.well-known/security.txt",
        text("/.well-known/security.txt"),
        {
          ...identity,
          origin: "https://example.invalid",
        }
      )
    ).toMatch(/Canonical/u)
    const otherKey = { ...identity, fingerprint: "0".repeat(40) }
    expect(subjectProblem("/posts.asc", text("/posts.asc"), otherKey)).toMatch(
      /declares key/u
    )
    expect(
      subjectProblem(
        "/.well-known/security.txt",
        text("/.well-known/security.txt"),
        otherKey
      )
    ).toMatch(/openpgp4fpr/u)
    expect(
      subjectProblem("/canary.asc", text("/canary.asc"), {
        ...identity,
        userIds: ["mallory <mail@fiona.sm>"],
      })
    ).toMatch(/does not certify/u)
  })
})

describe("subjectProblem on altered statements", () => {
  const canary = text("/canary.asc")
  const posts = text("/posts.asc")
  const security = text("/.well-known/security.txt")

  it.each([
    [
      "no canary declaration",
      canary.replace("this is a pgp key canary.", ""),
      /canary declaration appears 0 times/u,
    ],
    [
      "two identity lines",
      `${canary}\ni am ${identity.userIds[0]}.\n`,
      /identity line appears 2 times/u,
    ],
    [
      "no as-of line",
      canary.replace(/^as of .*$/mu, ""),
      /as-of line appears 0 times/u,
    ],
    [
      "an as-of date that is not a calendar day",
      canary.replace(/^as of .*$/mu, "as of 31 february 2026 13:59 utc:"),
      /Invalid (long|ISO) date/u,
    ],
    [
      "an as-of time that is not a time of day",
      canary.replace(/^as of (.*) \d{2}:\d{2} utc:$/mu, "as of $1 24:00 utc:"),
      /not a time of day/u,
    ],
    [
      "no renew-by date",
      canary.replace(/freshly signed statement by [^,]+,/u, "fresh statement,"),
      /renew-by date 0 times/u,
    ],
  ])("refuses a canary with %s", (_label, altered, reason) => {
    expect(subjectProblem("/canary.asc", altered, identity)).toMatch(reason)
  })

  it.each([
    [
      "a second fingerprint line",
      `${posts}\nkey fingerprint: x\n`,
      /fingerprint line appears 2 times/u,
    ],
    [
      "a duplicated entry",
      `${posts}\n${"1".repeat(64)}  a\n${"2".repeat(64)}  a\n`,
      /more than one entry for "a"/u,
    ],
    [
      "no entries",
      posts.replaceAll(/^[0-9a-f]{64} {2}.*$/gmu, ""),
      /lists no posts/u,
    ],
    [
      "an uncertified title",
      posts.replace(identity.userIds[0] ?? "", "someone <x@y>"),
      /does not certify/u,
    ],
  ])("refuses a manifest with %s", (_label, altered, reason) => {
    expect(subjectProblem("/posts.asc", altered, identity)).toMatch(reason)
  })

  it.each([
    ["no Contact", security.replace(/^Contact: .*$/mu, ""), /no Contact/u],
    [
      "two Expires",
      `${security}\nExpires: 2030-01-01T00:00:00Z\n`,
      /exactly one RFC 3339 Expires/u,
    ],
    [
      "an Expires that is not a date",
      security.replace(/^Expires: .*$/mu, "Expires: soon"),
      /exactly one RFC 3339 Expires/u,
    ],
    [
      "a Contact that is not a URI",
      security.replace(/^Contact: .*$/mu, "Contact: mail@fiona.sm"),
      /is not a URI/u,
    ],
    [
      "a plain http web Contact",
      security.replace(
        /^Contact: .*$/mu,
        "Contact: http://example.invalid/security"
      ),
      /without https/u,
    ],
    [
      "an Expires on a day the calendar lacks",
      security.replace(/^Expires: .*$/mu, "Expires: 2027-02-30T00:00:00Z"),
      /Invalid ISO date|exactly one RFC 3339 Expires/u,
    ],
    [
      "no Canonical",
      security.replace(/^Canonical: .*$/mu, ""),
      /no Canonical field/u,
    ],
    ["a malformed line", `${security}\nnot a field\n`, /is not a field/u],
  ])("refuses a security.txt with %s", (_label, altered, reason) => {
    expect(
      subjectProblem("/.well-known/security.txt", altered, identity)
    ).toMatch(reason)
  })

  it.each([
    "Contact: https://example.invalid/security",
    "Contact: mailto:mail@fiona.sm",
  ])("accepts a security.txt with %s", (contact) => {
    expect(
      subjectProblem(
        "/.well-known/security.txt",
        security.replace(/^Contact: .*$/mu, contact),
        identity
      )
    ).toBeUndefined()
  })

  it("does not judge whether a security.txt has expired, only its form", () => {
    expect(
      subjectProblem(
        "/.well-known/security.txt",
        security.replace(/^Expires: .*$/mu, "Expires: 2000-01-01T00:00:00Z"),
        identity
      )
    ).toBeUndefined()
  })
})

describe("hasSubjectCheck", () => {
  it("knows only the published artifact paths", () => {
    expect(Object.keys(published).every(hasSubjectCheck)).toBe(true)
    expect(hasSubjectCheck("/fiona.asc")).toBe(false)
    expect(subjectProblem("/fiona.asc", text("/canary.asc"), identity)).toMatch(
      /no subject check/u
    )
  })
})

describe("statedEnd and hasEnded", () => {
  it("reads the canary's renew-by date and the security.txt Expires", () => {
    expect(statedEnd("/canary.asc", text("/canary.asc"))).toMatch(
      /^\d{4}-\d{2}-\d{2}$/u
    )
    expect(
      statedEnd("/.well-known/security.txt", text("/.well-known/security.txt"))
    ).toMatch(/^\d{4}-\d{2}-\d{2}T/u)
    expect(statedEnd("/posts.asc", text("/posts.asc"))).toBeUndefined()
  })

  it("treats a renew-by date as lasting through that whole day", () => {
    expect(hasEnded("2027-01-03", new Date("2027-01-03T23:59:59Z"))).toBe(false)
    expect(hasEnded("2027-01-03", new Date("2027-01-04T00:00:00Z"))).toBe(true)
    expect(
      hasEnded("2027-01-03T12:00:00Z", new Date("2027-01-03T12:00:00Z"))
    ).toBe(true)
  })
})
