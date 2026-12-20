import { canary } from "@/lib/canary/canary"
import { feedPath, siteLanguage } from "@/lib/site/site-constants"

export const site = {
  name: canary.displayName,
  homeTitle: "Fiona's website",
  possessive: `${canary.displayName}'s`,
  description:
    "Principal software engineer working in distributed systems, Go, Rust, cloud infrastructure and security. Explore projects, experience and CV.",
  url: canary.siteOrigin,
  locale: "en_GB",
  language: siteLanguage,
  feedPath,
} as const

export function absoluteUrl(path = "/"): string {
  const normalized = path.startsWith("/") ? path : `/${path}`
  return new URL(normalized, `${site.url}/`).toString()
}

export function isRelativeAssetPath(href: string): boolean {
  if (!href.startsWith("/") || href.startsWith("//") || href.includes("..")) {
    return false
  }

  const segments = href.slice(1).split("/")
  return (
    segments.length > 0 &&
    segments.every((segment) => /^[\w.-]+$/.test(segment))
  )
}
