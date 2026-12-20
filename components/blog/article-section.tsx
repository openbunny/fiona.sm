"use client"

import { createContext, useContext } from "react"
import type { ReactElement, ReactNode } from "react"

const SectionNumbers = createContext<ReadonlyMap<string, number>>(new Map())

export function SectionNumbersProvider({
  numbers,
  children,
}: {
  readonly numbers: ReadonlyMap<string, number>
  readonly children: ReactNode
}): ReactElement {
  return (
    <SectionNumbers.Provider value={numbers}>
      {children}
    </SectionNumbers.Provider>
  )
}

export type ArticleHeading = {
  readonly id: string
  readonly title: string
}

export function ArticleSection({
  heading,
  children,
}: {
  readonly heading: ArticleHeading
  readonly children: ReactNode
}): ReactElement {
  const number = useContext(SectionNumbers).get(heading.id)
  return (
    <section aria-labelledby={heading.id} className="flex flex-col gap-5">
      <h2
        id={heading.id}
        className="mt-8 flex scroll-mt-6 items-baseline gap-3 font-sc text-[0.8125rem] leading-[1.7] text-ink-deep"
      >
        {number === undefined ? null : (
          <span
            aria-hidden="true"
            className="shrink-0 font-display text-[0.9375rem] tracking-normal text-ink-mid"
          >
            {number}.
          </span>
        )}
        {heading.title}
      </h2>
      {children}
    </section>
  )
}
