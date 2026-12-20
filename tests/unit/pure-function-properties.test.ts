import fc from "fast-check"
import { describe, expect, it } from "vitest"

import { addIsoDays, parseIsoDate } from "@/lib/iso-date"
import { collectViolations } from "@/lib/pinned-deps"
import { shellTokens } from "@/lib/shell/shell-tokens"

const isoDay = fc
  .date({
    min: new Date("1970-01-01T00:00:00Z"),
    max: new Date("2100-12-30T00:00:00Z"),
    noInvalidDate: true,
  })
  .map((date) => date.toISOString().slice(0, 10))

const dayOffset = fc.integer({ min: -3650, max: 3650 })

const exactVersion = fc
  .tuple(
    fc.integer({ min: 0, max: 99 }),
    fc.integer({ min: 0, max: 99 }),
    fc.integer({ min: 0, max: 99 })
  )
  .map(([major, minor, patch]) => `${major}.${minor}.${patch}`)

const softVersion = fc.oneof(
  fc.constant("*"),
  fc.constant("latest"),
  fc.constant("x"),
  fc.constant("latest.x"),
  exactVersion.map((version) => `^${version}`),
  exactVersion.map((version) => `~${version}`),
  exactVersion.map((version) => `>=${version}`),
  fc.tuple(exactVersion, exactVersion).map(([low, high]) => `${low} - ${high}`),
  fc.tuple(exactVersion, exactVersion).map(([low, high]) => `${low} || ${high}`)
)

const spelledDay = fc
  .tuple(
    fc.integer({ min: 0, max: 9999 }),
    fc.integer({ min: 1, max: 12 }),
    fc.integer({ min: 1, max: 31 })
  )
  .map(
    ([year, month, day]) =>
      `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
  )

const command = fc.string({ maxLength: 200 })

function isCalendarDay(spelled: string): boolean {
  const date = new Date(`${spelled}T00:00:00Z`)
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === spelled
  )
}

function daysRoundTrip(day: string, offset: number): boolean {
  const shifted = addIsoDays(day, offset)
  return addIsoDays(shifted, -offset) === day
}

function shiftedDayIsValid(day: string, offset: number): boolean {
  const shifted = addIsoDays(day, offset)
  parseIsoDate(shifted)
  return /^\d{4}-\d{2}-\d{2}$/u.test(shifted)
}

function readsOrRefuses(spelled: string): boolean {
  if (isCalendarDay(spelled)) {
    return parseIsoDate(spelled).toISOString().slice(0, 10) === spelled
  }
  try {
    parseIsoDate(spelled)
    return false
  } catch (error) {
    return String(error).includes("Invalid ISO date")
  }
}

function tokenizedRejoins(text: string): boolean {
  try {
    return (
      shellTokens(text)
        .map((token) => token.text)
        .join("") === text
    )
  } catch (error) {
    return String(error).includes("Unbalanced quotes")
  }
}

function kindsAreNamed(text: string): boolean {
  const kinds = new Set(["cmd", "flag", "str", "text", "space"])
  try {
    return shellTokens(text).every((token) => kinds.has(token.kind))
  } catch {
    return true
  }
}

function pinsAreClassified(exact: string, soft: string): boolean {
  const accepted = collectViolations({ dependencies: { a: exact } })
  const refused = collectViolations({ dependencies: { a: soft } })
  return (
    accepted.violations.length === 0 &&
    refused.violations.length === 1 &&
    refused.violations[0]?.version === soft
  )
}

function countsScannedFields(versions: ReadonlyArray<string>): boolean {
  const dependencies = Object.fromEntries(
    versions.map((version, index) => [`pkg-${String(index)}`, version])
  )
  return collectViolations({ dependencies }).fieldsScanned === 1
}

describe("ISO dates", () => {
  it("returns the same day after adding and subtracting the same offset", () => {
    expect(() =>
      fc.assert(fc.property(isoDay, dayOffset, daysRoundTrip))
    ).not.toThrow()
  })

  it("keeps every shifted day a valid ISO date", () => {
    expect(() =>
      fc.assert(fc.property(isoDay, dayOffset, shiftedDayIsValid))
    ).not.toThrow()
  })

  it("reads a calendar day and refuses every other spelling", () => {
    expect(() =>
      fc.assert(fc.property(spelledDay, readsOrRefuses))
    ).not.toThrow()
  })
})

describe("shellTokens", () => {
  it("rejoins to exactly the command it tokenized, or refuses unbalanced quotes", () => {
    expect(() =>
      fc.assert(fc.property(command, tokenizedRejoins))
    ).not.toThrow()
  })

  it("gives every token one of the five named kinds", () => {
    expect(() => fc.assert(fc.property(command, kindsAreNamed))).not.toThrow()
  })
})

describe("collectViolations", () => {
  it("accepts every exact version and flags every soft one", () => {
    expect(() =>
      fc.assert(fc.property(exactVersion, softVersion, pinsAreClassified))
    ).not.toThrow()
  })

  it("counts each dependency field it scanned", () => {
    expect(() =>
      fc.assert(
        fc.property(
          fc.array(exactVersion, { minLength: 1, maxLength: 5 }),
          countsScannedFields
        )
      )
    ).not.toThrow()
  })
})
