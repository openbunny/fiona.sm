function fingerprintGroups(fingerprint: string): ReadonlyArray<string> {
  const clean = fingerprint.replaceAll(/\s/g, "").toUpperCase()
  if (!/^(?:[0-9A-F]{40}|[0-9A-F]{64})$/.test(clean)) {
    throw new Error(
      "Expected a fingerprint with 40 hex characters for v4 or 64 for v6"
    )
  }

  const groups = clean.match(/.{4}/g)
  if (!groups) {
    throw new Error(
      "Expected a fingerprint with 40 hex characters for v4 or 64 for v6"
    )
  }

  return groups
}

export function fingerprintRows(fingerprint: string): {
  readonly top: string
  readonly bottom: string
} {
  const groups = fingerprintGroups(fingerprint)
  return {
    top: groups.slice(0, groups.length / 2).join(" "),
    bottom: groups.slice(groups.length / 2).join(" "),
  }
}

export function fingerprintLine(fingerprint: string): string {
  return fingerprintGroups(fingerprint).join(" ")
}

const groupCountWords: Readonly<Record<number, string>> = {
  10: "ten",
  16: "sixteen",
}

export function fingerprintSpoken(fingerprint: string): string {
  const groups = fingerprintGroups(fingerprint)
  const count = groupCountWords[groups.length] ?? String(groups.length)
  return `in ${count} groups of four: ${groups.join(" ")}`
}

export function fingerprintLines(fingerprint: string): ReadonlyArray<string> {
  const groups = fingerprintGroups(fingerprint)
  const perLine = groups.length === 10 ? 5 : 4
  const lines: string[] = []
  for (let start = 0; start < groups.length; start += perLine) {
    lines.push(groups.slice(start, start + perLine).join(" "))
  }
  return lines
}
