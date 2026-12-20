import fc from "fast-check"
import { afterEach, describe, expect, it, vi } from "vitest"

import {
  addIsoDays,
  daysUntil,
  formatLongDate,
  formatLongDateTime,
  formatShortDate,
  formatShortDateTime,
  isoDateMidnightUtc,
  nowIsoUtc,
  parseIsoDate,
  parseLongDate,
  statementDate,
  statementDateTime,
  toIsoInstant,
} from "@/lib/iso-date"

const isoDay = fc
  .date({
    min: new Date("1970-01-01T00:00:00Z"),
    max: new Date("2100-12-30T00:00:00Z"),
    noInvalidDate: true,
  })
  .map((date) => date.toISOString().slice(0, 10))

const dayOffset = fc.integer({ min: -3650, max: 3650 })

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

afterEach(() => {
  vi.useRealTimers()
})

describe("formatLongDate", () => {
  it("formats an ISO date in English, UTC", () => {
    expect(formatLongDate("2026-08-25")).toBe("25 August 2026")
  })

  it("rejects a string that is not YYYY-MM-DD", () => {
    expect(() => formatLongDate("25 August 2026")).toThrow(/Invalid ISO date/)
  })

  it("rejects a calendar-invalid date instead of overflowing", () => {
    expect(() => formatLongDate("2026-02-31")).toThrow(/Invalid ISO date/)
  })
})

describe("formatShortDate", () => {
  it("formats an ISO date as dd/mm/yyyy, UTC", () => {
    expect(formatShortDate("2026-08-25")).toBe("25/08/2026")
    expect(formatShortDate("2026-12-08")).toBe("08/12/2026")
  })

  it("rejects a calendar-invalid date instead of overflowing", () => {
    expect(() => formatShortDate("2026-02-31")).toThrow(/Invalid ISO date/)
  })
})

describe("formatShortDateTime", () => {
  it("formats an ISO instant as dd/mm/yyyy hh:mm UTC", () => {
    expect(formatShortDateTime("2026-08-25T17:05:22Z")).toBe(
      "25/08/2026 17:05 UTC"
    )
  })
})

describe("daysUntil", () => {
  it("counts whole utc days between two iso dates", () => {
    expect(daysUntil("2026-11-25", "2026-08-25")).toBe(92)
  })

  it("is zero on the same day", () => {
    expect(daysUntil("2026-08-25", "2026-08-25")).toBe(0)
  })

  it("is negative after the target date", () => {
    expect(daysUntil("2026-08-25", "2026-08-26")).toBe(-1)
  })

  it("rejects an invalid iso date", () => {
    expect(() => daysUntil("2026-02-31", "2026-08-25")).toThrow(/Invalid ISO/)
  })
})

describe("addIsoDays", () => {
  it("adds days in utc without overflowing the month", () => {
    expect(addIsoDays("2026-08-25", 92)).toBe("2026-11-25")
  })

  it("steps onto the leap day of a leap year", () => {
    expect(addIsoDays("2028-02-28", 1)).toBe("2028-02-29")
  })

  it("crosses a year boundary", () => {
    expect(addIsoDays("2026-12-31", 1)).toBe("2027-01-01")
  })

  it("rejects an invalid calendar date", () => {
    expect(() => addIsoDays("2026-02-31", 1)).toThrow(/Invalid ISO/)
  })

  it("rejects a result it would not accept back", () => {
    expect(() => addIsoDays("9999-12-31", 1)).toThrow(/Invalid ISO date/)
  })

  it("rejects a shift that lands outside the representable range", () => {
    expect(() => addIsoDays("2026-08-25", Number.MAX_SAFE_INTEGER)).toThrow(
      /Invalid ISO date/
    )
  })
})

describe("isoDateMidnightUtc", () => {
  it("renders an iso date as an rfc 3339 instant at utc midnight", () => {
    expect(isoDateMidnightUtc("2026-09-30")).toBe("2026-09-30T00:00:00Z")
  })

  it("rejects a calendar-invalid date instead of overflowing", () => {
    expect(() => isoDateMidnightUtc("2026-02-31")).toThrow(/Invalid ISO date/)
  })

  it("rejects a string that is not YYYY-MM-DD", () => {
    expect(() => isoDateMidnightUtc("30 september 2026")).toThrow(
      /Invalid ISO date/
    )
  })
})

describe("toIsoInstant", () => {
  it("drops milliseconds and keeps the utc designator", () => {
    expect(toIsoInstant(new Date("2024-01-02T03:04:05.987Z"))).toBe(
      "2024-01-02T03:04:05Z"
    )
  })
})

describe("nowIsoUtc", () => {
  it("returns the current utc instant to the second, without milliseconds", () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-08-25T17:05:22.481Z"))
    expect(nowIsoUtc()).toBe("2026-08-25T17:05:22Z")
  })
})

describe("statementDate and statementDateTime", () => {
  it("spell dates as signed statements do, lowercased", () => {
    expect(statementDate("2026-08-25")).toBe("25 august 2026")
    expect(statementDateTime("2026-08-25T17:05:22Z")).toBe(
      "25 august 2026 17:05 utc"
    )
  })
})

describe("formatLongDateTime", () => {
  it("formats an ISO instant in English, UTC, to the minute", () => {
    expect(formatLongDateTime("2026-08-25T17:05:22Z")).toBe(
      "25 August 2026 17:05 UTC"
    )
  })

  it("keeps midnight in a 24-hour clock", () => {
    expect(formatLongDateTime("2026-01-01T00:00:00Z")).toBe(
      "1 January 2026 00:00 UTC"
    )
  })

  it("rejects a date without a time", () => {
    expect(() => formatLongDateTime("2026-08-25")).toThrow(
      /Invalid ISO instant/
    )
  })

  it("rejects an instant with milliseconds or an offset", () => {
    expect(() => formatLongDateTime("2026-08-25T17:05:22.481Z")).toThrow(
      /Invalid ISO instant/
    )
    expect(() => formatLongDateTime("2026-08-25T17:05:22+02:00")).toThrow(
      /Invalid ISO instant/
    )
  })

  it("rejects a calendar-invalid instant instead of overflowing", () => {
    expect(() => formatLongDateTime("2026-02-31T00:00:00Z")).toThrow(
      /Invalid ISO instant/
    )
  })
})

describe("parseLongDate", () => {
  it("reads back what statementDate writes", () => {
    expect(parseLongDate(statementDate("2026-11-23"))).toBe("2026-11-23")
    expect(parseLongDate(statementDate("2026-12-02"))).toBe("2026-12-02")
  })

  it.each([
    "2026-11-23",
    "23 nov 2026",
    "23 November 2026",
    "023 november 2026",
  ])("rejects %p", (text) => {
    expect(() => parseLongDate(text)).toThrow(`Invalid long date: ${text}`)
  })

  it("rejects a day the month does not have", () => {
    expect(() => parseLongDate("31 february 2026")).toThrow(
      "Invalid ISO date: 2026-02-31"
    )
  })
})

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
