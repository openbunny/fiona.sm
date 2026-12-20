import type { ReactElement, ReactNode } from "react"

import { PageHead } from "@/components/page-head"
import { formatShortDate } from "@/lib/iso-date"

export function PageTitle({
  title,
  lastChangedAt,
  lead,
}: {
  readonly title: ReactNode
  readonly lastChangedAt: string
  readonly lead?: ReactNode
}): ReactElement {
  return (
    <PageHead
      eyebrow={
        <time dateTime={lastChangedAt}>
          {`Site last changed ${formatShortDate(lastChangedAt.slice(0, 10))}`}
        </time>
      }
      title={title}
      lead={lead}
    />
  )
}
