import type { ReactElement } from "react"

import type { CollectedCitations } from "@/lib/blog/citation-collector"
import type { Reference } from "@/lib/content-types"

function backLinkLabel(
  number: number,
  occurrence: number,
  occurrences: number
): string {
  return occurrences > 1
    ? `Back to citation ${String(number)}, occurrence ${String(occurrence)} of ${String(occurrences)}`
    : `Back to citation ${String(number)}`
}

export function Bibliography({
  items,
  cited,
  anchorId = (id) => id,
}: {
  readonly items: readonly Reference[]
  readonly cited: CollectedCitations
  readonly anchorId?: (id: string, number: number) => string
}): ReactElement {
  return (
    <ol className="flex flex-col gap-3 text-[1rem] leading-[1.7]">
      {cited.order.map((id) => {
        const reference = items.find((item) => item.id === id)
        if (reference === undefined) {
          throw new Error(
            `Bibliography has no entry for the cited id "${id}". Add a Reference with that id to items, or remove the citation.`
          )
        }
        const number = cited.numberOf(id)
        const count = cited.occurrenceCount(id)
        const anchor = anchorId(id, number)
        return (
          <li key={anchor} id={`ref-${anchor}`}>
            [{String(number)}] {reference.authors} ({String(reference.year)}).{" "}
            {reference.title}. {reference.venue}.
            {reference.url === undefined ? null : (
              <>
                {" "}
                <a
                  href={reference.url}
                  className="link"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Source
                </a>
              </>
            )}
            {Array.from({ length: Math.max(count, 1) }, (_value, index) => (
              <span key={index}>
                {" "}
                <a
                  href={`#cite-${anchor}-${String(index + 1)}`}
                  className="link"
                >
                  <span className="sr-only">
                    {backLinkLabel(number, index + 1, count)}
                  </span>
                  <span aria-hidden="true">
                    {count > 1 ? `^${String(index + 1)}` : "^"}
                  </span>
                </a>
              </span>
            ))}
          </li>
        )
      })}
    </ol>
  )
}
