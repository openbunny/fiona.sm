import { ChevronIcon, cn } from "@openbunny/react"
import Link from "next/link"
import type { ReactElement } from "react"

import { JsonLd } from "@/components/json-ld"
import { PathTrail, pathSegments } from "@/components/path-link"
import { bannerPostFor } from "@/lib/blog/posts"
import { formatLongDate } from "@/lib/iso-date"
import { barSpecFor, entryLabel } from "@/lib/site/navigation"
import { breadcrumbJsonLd } from "@/lib/site/structured-data"

const ENTRY_COLUMNS = 3

export function SiteBar({ route }: { readonly route: string }): ReactElement {
  const spec = barSpecFor(route)
  const breadcrumbs = breadcrumbJsonLd(route)
  const parentHref = spec.parentHref
  const wrapsToRows = spec.entries.length > ENTRY_COLUMNS
  const parentLabel = spec.segments
    .slice(0, -1)
    .map((segment) => segment.label)
    .join("/")

  const entries =
    spec.entries.length === 0 ? null : (
      <div
        className={cn(
          "w-fit items-baseline gap-x-6 text-right",
          wrapsToRows
            ? "ml-auto grid grid-cols-[auto_auto] justify-items-end gap-y-2"
            : "flex"
        )}
      >
        {spec.entries.map((entry) => (
          <Link
            key={entry.href}
            href={entry.href}
            className="no-underline hover:text-ink hover:underline"
          >
            {entryLabel(entry)}
          </Link>
        ))}
      </div>
    )

  const back =
    parentHref === null ? null : (
      <Link
        href={parentHref}
        aria-label={`up to ${parentLabel}`}
        className={cn("chip", wrapsToRows && "absolute top-0 right-0")}
      >
        <ChevronIcon direction="left" />
      </Link>
    )

  return (
    <>
      {breadcrumbs === null ? null : <JsonLd data={breadcrumbs} />}
      <LatestPostBanner route={route} />
      <nav
        aria-label="path and directory listing"
        className={cn(
          "no-print relative flex flex-wrap items-center justify-between gap-x-6 gap-y-2 font-mono text-[0.72rem] text-muted",
          wrapsToRows && parentHref !== null && "pr-14 sm:pr-16"
        )}
      >
        <p className="chip">
          <PathTrail
            segments={spec.segments}
            linkClassName="no-underline hover:text-ink hover:underline"
          />
        </p>
        {wrapsToRows ? (
          entries
        ) : (
          <div className="flex items-center gap-x-6">
            {entries}
            {back}
          </div>
        )}
        {wrapsToRows ? back : null}
      </nav>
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
    <p className="chip no-print mb-4 w-full justify-center gap-x-2 border border-line bg-sprout-fill">
      <span>{banner.label}</span>
      <PathTrail
        segments={pathSegments(banner.post.href)}
        linkClassName="link -my-1.5 inline-block py-1.5 no-underline hover:underline"
      />
      <span className="text-ink">· {formatLongDate(banner.post.date)}</span>
    </p>
  )
}
