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
