export type CitationMark = {
  readonly id: string
  readonly number: number
  readonly occurrence: number
}

export type CollectedCitations = {
  readonly order: readonly string[]
  readonly numberOf: (id: string) => number
  readonly occurrenceCount: (id: string) => number
}

export type CitationCollector = {
  readonly cite: (ids: readonly string[]) => readonly CitationMark[]
  readonly close: () => CollectedCitations
}

function assertNoRepeats(ids: readonly string[], context: string): void {
  const repeated = ids.filter((id, index) => ids.indexOf(id) !== index)
  if (repeated.length > 0) {
    throw new Error(`${context} repeats ${repeated.join(", ")}.`)
  }
}

export function createCitationCollector(
  pinnedNumbering?: readonly string[]
): CitationCollector {
  if (pinnedNumbering !== undefined) {
    assertNoRepeats(pinnedNumbering, "the pinned citation numbering")
  }
  const firstAppearance: string[] = []
  const occurrences = new Map<string, number>()
  let closed = false

  function numberOf(id: string): number {
    if (pinnedNumbering === undefined) {
      const position = firstAppearance.indexOf(id)
      return position === -1 ? firstAppearance.length + 1 : position + 1
    }
    const position = pinnedNumbering.indexOf(id)
    if (position === -1) {
      throw new Error(
        `the article cites "${id}", which its pinned citation numbering omits. Published numbers are part of the signed article text; a new citation needs a new revision.`
      )
    }
    return position + 1
  }

  return {
    cite(ids) {
      if (closed) {
        throw new Error(
          `cite(${ids.map((id) => `"${id}"`).join(", ")}) ran after the bibliography was collected. Call cite while building the article body, not inside a component that renders later.`
        )
      }
      if (ids.length === 0) {
        throw new Error("cite needs at least one reference id.")
      }
      assertNoRepeats(ids, "one citation group")
      return ids.map((id) => {
        const number = numberOf(id)
        if (!firstAppearance.includes(id)) firstAppearance.push(id)
        const occurrence = (occurrences.get(id) ?? 0) + 1
        occurrences.set(id, occurrence)
        return { id, number, occurrence }
      })
    },
    close() {
      closed = true
      if (pinnedNumbering !== undefined) {
        const neverCited = pinnedNumbering.filter((id) => !occurrences.has(id))
        if (neverCited.length > 0) {
          throw new Error(
            `the pinned citation numbering lists ${neverCited.join(", ")}, which the article never cites.`
          )
        }
      }
      const order = pinnedNumbering ?? [...firstAppearance]
      return {
        order,
        numberOf(id) {
          if (!occurrences.has(id)) {
            throw new Error(`the article never cites "${id}".`)
          }
          return numberOf(id)
        },
        occurrenceCount: (id) => occurrences.get(id) ?? 0,
      }
    },
  }
}
