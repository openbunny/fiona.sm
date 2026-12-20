import { parseLongDate } from "@/lib/iso-date"

const renewByLine = /freshly signed statement by (\d{1,2} [a-z]+ \d{4})/

export function statementRenewBy(cleartext: string): string {
  const matches = [...cleartext.matchAll(new RegExp(renewByLine, "g"))]
  const longDate = matches.at(0)?.[1]
  if (matches.length !== 1 || longDate === undefined) {
    throw new Error(
      `Statement names a renew-by date ${matches.length} times, expected exactly once`
    )
  }

  return parseLongDate(longDate)
}
