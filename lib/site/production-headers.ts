const transportHeaders: ReadonlySet<string> = new Set([
  "accept-ranges",
  "age",
  "alt-svc",
  "cf-cache-status",
  "cf-ray",
  "connection",
  "content-encoding",
  "content-length",
  "content-type",
  "date",
  "etag",
  "last-modified",
  "location",
  "server",
  "transfer-encoding",
  "vary",
])

const ruleHeader = /^[ \t]+(?:! )?([\w!#$%&'*+.^`|~-]+)(?::|$)/gmu

export function declaredHeaderNames(headersFile: string): ReadonlySet<string> {
  return new Set(
    [...headersFile.matchAll(ruleHeader)].map(([, key = ""]) =>
      key.toLowerCase()
    )
  )
}

export function undeclaredHeaders(
  response: Headers,
  declared: ReadonlySet<string>
): string[] {
  return [...response.keys()]
    .filter((key) => !declared.has(key) && !transportHeaders.has(key))
    .sort()
}
