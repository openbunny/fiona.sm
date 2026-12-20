import type { ReactElement } from "react"

import { BandSection } from "@/components/band-section"

import { canary } from "@/lib/canary/canary"
import type { CanaryArchive } from "@/lib/canary/canary-history"
import { formatShortDate } from "@/lib/iso-date"

type HistoryEntry = {
  readonly signedOn: string
  readonly href: string
}

export function CanaryHistory({
  number,
  archives,
}: {
  readonly number: string
  readonly archives: ReadonlyArray<CanaryArchive>
}): ReactElement {
  const entries: ReadonlyArray<HistoryEntry> = [
    { signedOn: canary.signedOn, href: canary.statementHref },
    ...archives.filter((archive) => archive.signedOn !== canary.signedOn),
  ]

  return (
    <BandSection id="history" number={number} heading="Statement history" wide>
      <ul className="flex flex-col gap-2">
        {entries.map((entry) => (
          <li
            key={entry.href}
            className="flex items-baseline justify-between gap-4 hover:bg-paper-deep"
          >
            <a href={entry.href} className="link">
              <code>
                <time dateTime={entry.signedOn}>
                  {formatShortDate(entry.signedOn)}
                </time>
              </code>
            </a>
            <a
              href={entry.href}
              download
              aria-label={`Download the statement signed ${formatShortDate(entry.signedOn)}`}
              className="link font-sc text-[0.75rem]"
            >
              Download
            </a>
          </li>
        ))}
      </ul>
    </BandSection>
  )
}
