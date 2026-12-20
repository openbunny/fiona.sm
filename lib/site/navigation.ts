import { canary } from "@/lib/canary/canary"

type BarEntry = {
  readonly name: string
  readonly href: string
}

export type BarSpec = {
  readonly entries: readonly BarEntry[]
}

export const siteSections = [
  { href: "/cv", label: "CV" },
  { href: "/blog", label: "Blog" },
  { href: "/canary", label: "Canary" },
] as const

export function sectionFor(route: string): string | null {
  const found = siteSections.find(
    ({ href }) => route === href || route.startsWith(`${href}/`)
  )
  return found === undefined ? null : found.href
}

const securityTxtHref = "/.well-known/security.txt"

export function barSpecFor(route: string): BarSpec {
  switch (route) {
    case "/blog":
      return {
        entries: [{ name: "verify-posts", href: "/blog/verify-posts" }],
      }
    case "/canary":
      return {
        entries: [
          { name: "canary.asc", href: canary.statementHref },
          { name: "fiona.asc", href: canary.publicKeyHref },
          { name: "security.txt", href: securityTxtHref },
          { name: "llms.txt", href: "/llms.txt" },
        ],
      }
    default:
      return { entries: [] }
  }
}
