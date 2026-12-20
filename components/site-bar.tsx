import { cn } from "@openbunny/react"
import Link from "next/link"
import type { ReactElement } from "react"

import { JsonLd } from "@/components/json-ld"
import { PathTrail } from "@/components/path-link"
import { SunWavesMark } from "@/components/sun-waves-mark"
import { bannerPostFor } from "@/lib/blog/posts"
import { formatLongDate } from "@/lib/iso-date"
import {
  barSpecFor,
  entryLabel,
  sectionFor,
  siteSections,
} from "@/lib/site/navigation"
import { site } from "@/lib/site/site"
import { breadcrumbJsonLd } from "@/lib/site/structured-data"

const navLink =
  "font-sc text-[0.75rem] leading-none tracking-[0.24em] underline-offset-[6px] decoration-line hover:underline focus-visible:underline"

const trailLink = "link no-underline hover:underline"

export function SiteBar({ route }: { readonly route: string }): ReactElement {
  const spec = barSpecFor(route)
  const breadcrumbs = breadcrumbJsonLd(route)
  const current = sectionFor(route)

  return (
    <>
      {breadcrumbs === null ? null : <JsonLd data={breadcrumbs} />}
      <LatestPostBanner route={route} />
      <nav
        aria-label="Site"
        className="no-print flex min-h-[88px] flex-col items-center justify-center gap-4 border-b border-line px-6 py-4 sm:px-8 lg:min-h-16 lg:flex-row lg:justify-between lg:py-0"
      >
        <Link
          href="/"
          aria-current={route === "/" ? "page" : undefined}
          className={cn(navLink, "flex items-center gap-3 text-ink-deep")}
        >
          <SunWavesMark className="h-6 w-auto" />
          {site.name}
        </Link>
        <ul className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
          {siteSections.map(({ href, label }) => (
            <li key={href} className="flex">
              <Link
                href={href}
                aria-current={route === href ? "page" : undefined}
                className={cn(
                  navLink,
                  "inline-block py-1.5 text-ink",
                  current === href && "underline"
                )}
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {route === "/" ? null : (
        <nav
          aria-label="Path and directory listing"
          className="no-print flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b border-line px-6 py-3 font-mono text-[0.9375rem] text-ink-mid sm:px-8"
        >
          <p>
            <PathTrail segments={spec.segments} linkClassName={trailLink} />
          </p>
          {spec.entries.length === 0 ? null : (
            <p className="flex flex-wrap gap-x-6 gap-y-1">
              {spec.entries.map((entry) => (
                <Link
                  key={entry.href}
                  href={entry.href}
                  className={cn(trailLink, "inline-block py-0.5")}
                >
                  {entryLabel(entry)}
                </Link>
              ))}
            </p>
          )}
        </nav>
      )}
    </>
  )
}

function LatestPostBanner({
  route,
}: {
  readonly route: string
}): ReactElement | null {
  const banner = bannerPostFor(route)
  if (banner === undefined) {
    return null
  }

  return (
    <p className="no-print flex flex-wrap items-baseline justify-center gap-x-2 border-b border-line bg-ink-wash px-6 py-2 text-center text-[0.9375rem] text-ink-deep">
      <span className="label text-ink-deep">{banner.label}</span>
      <Link
        href={banner.post.href}
        className="link -my-1.5 inline-block py-1.5 italic"
      >
        {banner.post.title}
      </Link>
      <span>· {formatLongDate(banner.post.date)}</span>
    </p>
  )
}
