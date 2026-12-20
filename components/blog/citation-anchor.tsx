import type { ReactElement } from "react"

import type { CitationMark } from "@/lib/blog/citation-collector"

export function CitationAnchor({
  mark,
  children,
}: {
  readonly mark: CitationMark
  readonly children: ReactElement | string
}): ReactElement {
  return (
    <a
      id={`cite-${mark.id}-${String(mark.occurrence)}`}
      href={`#ref-${mark.id}`}
      className="text-ink hover:text-ink-deep hover:underline"
    >
      {children}
    </a>
  )
}
