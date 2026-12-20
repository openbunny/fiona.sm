const v4Fingerprint = /^[0-9A-F]{40}$/u

export function joinOrigin(siteOrigin: string, href: string): string {
  return `${siteOrigin}${href}`
}

export function httpsOriginBase(origin: string, fingerprint: string): string {
  let parsed: URL
  try {
    parsed = new URL(origin)
  } catch {
    throw new Error(`Invalid origin: ${origin}`)
  }

  if (
    parsed.protocol !== "https:" ||
    (parsed.pathname !== "" && parsed.pathname !== "/") ||
    parsed.search !== "" ||
    parsed.hash !== ""
  ) {
    throw new Error(`Invalid origin: ${origin}`)
  }

  if (!v4Fingerprint.test(fingerprint)) {
    throw new Error(`Invalid fingerprint: ${fingerprint}`)
  }

  return parsed.origin
}
