import { Fragment } from "react"
import type { ReactElement } from "react"

import { CitationAnchor } from "@/components/blog/citation-anchor"
import type { CitationMark } from "@/lib/blog/citation-collector"

export function CiteMarkLink({
  marks,
}: {
  readonly marks: readonly CitationMark[]
}): ReactElement {
  const [first] = marks
  if (first === undefined) {
    throw new Error("a citation group needs at least one mark.")
  }
  if (marks.length === 1) {
    return (
      <CitationAnchor
        mark={first}
      >{`[${String(first.number)}]`}</CitationAnchor>
    )
  }
  return (
    <span className="whitespace-nowrap">
      [
      {marks.map((mark, index) => (
        <Fragment key={mark.id}>
          {index > 0 ? ", " : null}
          <CitationAnchor mark={mark}>{String(mark.number)}</CitationAnchor>
        </Fragment>
      ))}
      ]
    </span>
  )
}
