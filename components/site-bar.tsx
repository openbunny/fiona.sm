import Link from "next/link"
import type { ReactElement } from "react"

import { PostTitle } from "@/components/blog/post-title"
import { SunWavesMark } from "@/components/sun-waves-mark"
import { bannerPostFor } from "@/lib/blog/posts"
import { cn } from "@/lib/cn"
import { formatShortDate } from "@/lib/iso-date"
import { barSpecFor, sectionFor, siteSections } from "@/lib/site/navigation"
import { site } from "@/lib/site/site"

const navLink =
  "font-sc text-[0.75rem] leading-none tracking-[0.21em] underline-offset-[6px] decoration-line hover:underline focus-visible:underline"

const fileLink =
  "inline-block py-0.5 font-mono text-[0.9375rem] leading-none text-ink-mid decoration-line underline-offset-[5px] hover:text-ink-deep hover:underline"

export function SiteBar({ route }: { readonly route: string }): ReactElement {
  const spec = barSpecFor(route)
  const current = sectionFor(route)

  return (
    <>
      <LatestPost route={route} />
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
      {spec.entries.length === 0 ? null : (
        <nav
          aria-label="Published files"
          className="no-print flex flex-wrap items-baseline justify-center gap-x-7 gap-y-2 border-b border-line px-6 py-2.5 sm:justify-end sm:px-8"
        >
          <ul className="flex flex-wrap items-baseline justify-center gap-x-6 gap-y-2">
            {spec.entries.map((entry) => (
              <li key={entry.href} className="flex">
                <Link href={entry.href} className={fileLink}>
                  {entry.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </>
  )
}

function LatestPost({
  route,
}: {
  readonly route: string
}): ReactElement | null {
  const banner = bannerPostFor(route)
  if (banner === undefined) {
    return null
  }

  return (
    <p className="no-print flex h-[38px] items-center justify-center overflow-hidden bg-ink-deep px-4 pt-0.5 text-center whitespace-nowrap text-ink-wash sm:px-6 sm:pt-0">
      <span className="flex min-w-0 items-baseline gap-x-2 sm:gap-x-3">
        <span className="shrink-0 font-sc text-[0.72rem] leading-none tracking-[0.18em] sm:tracking-[0.3em]">
          {banner.label}
        </span>
        <Link
          href={banner.post.href}
          className="min-w-0 truncate font-display text-[0.8125rem] leading-[1.5] decoration-ink-wash underline-offset-[3px] hover:underline focus-visible:underline sm:text-[0.9375rem]"
        >
          <PostTitle title={banner.post.title} />
        </Link>
        <span className="shrink-0 font-display text-[0.8125rem] leading-none text-ink-wash/80 sm:text-[0.9375rem]">
          ({formatShortDate(banner.post.date)})
        </span>
      </span>
    </p>
  )
}
