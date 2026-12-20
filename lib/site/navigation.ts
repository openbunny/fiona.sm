import { canary } from "@/lib/canary/canary"

export type PathSegment = {
  readonly label: string
  readonly href: string | null
}

type BarEntry = {
  readonly name: string
  readonly href: string
}

export type BarSpec = {
  readonly segments: readonly PathSegment[]
  readonly entries: readonly BarEntry[]
}

const ROOT_LABEL = "fiona.sm"

export function linkLabel(route: string): string {
  return route === "/" ? ROOT_LABEL : route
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

export function entryLabel(entry: BarEntry): string {
  return entry.href === securityTxtHref
    ? securityTxtHref
    : linkLabel(`/${entry.name}`)
}

function routeParts(route: string): readonly string[] {
  return route.split("/").filter((part) => part.length > 0)
}

const BLOG_PAGE_ROUTE_LENGTH = 3

function blogPageNumberFromParts(parts: readonly string[]): number | null {
  if (parts.length !== BLOG_PAGE_ROUTE_LENGTH) {
    return null
  }
  if (parts[0] !== "blog" || parts[1] !== "page") {
    return null
  }

  const pageNumber = Number(parts[2])
  return Number.isInteger(pageNumber) && pageNumber > 0 ? pageNumber : null
}

function segmentsFor(route: string): readonly PathSegment[] {
  const parts = routeParts(route)
  const blogPage = blogPageNumberFromParts(parts)
  if (blogPage !== null) {
    return [
      { label: ROOT_LABEL, href: "/" },
      { label: "blog", href: "/blog" },
      { label: `p${blogPage}`, href: null },
    ]
  }

  const segments: PathSegment[] = [
    { label: ROOT_LABEL, href: parts.length === 0 ? null : "/" },
  ]

  let builtHref = ""
  for (const [index, part] of parts.entries()) {
    builtHref += `/${part}`
    const isLast = index === parts.length - 1
    segments.push({ label: part, href: isLast ? null : builtHref })
  }

  return segments
}

function entriesFor(route: string): readonly BarEntry[] {
  switch (route) {
    case "/blog":
      return [{ name: "verify-posts", href: "/blog/verify-posts" }]
    case "/canary":
      return [
        { name: "canary.asc", href: canary.statementHref },
        { name: "fiona.asc", href: canary.publicKeyHref },
        {
          name: "security.txt",
          href: securityTxtHref,
        },
        { name: "llms.txt", href: "/llms.txt" },
      ]
    default:
      return []
  }
}

export function barSpecFor(route: string): BarSpec {
  return {
    segments: segmentsFor(route),
    entries: entriesFor(route),
  }
}
