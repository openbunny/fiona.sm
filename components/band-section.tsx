import type { ReactElement, ReactNode } from "react"

import { columnClass, narrowColumnClass } from "@/components/prose"

export function sectionNumbers<T extends string>(
  ids: readonly T[]
): (id: T) => string {
  return (id) => String(ids.indexOf(id) + 1)
}

export function BandSection({
  id,
  heading,
  number,
  aside,
  narrow = false,
  children,
}: {
  readonly id?: string
  readonly heading: ReactNode
  readonly number?: string
  readonly aside?: ReactNode
  readonly narrow?: boolean
  readonly children: ReactNode
}): ReactElement {
  return (
    <section id={id} className="scroll-mt-0">
      <div className="flex w-full items-center justify-center gap-4 bg-ink-deep px-6 py-[13px]">
        <h2 className="flex items-baseline gap-3 text-center font-sc text-[0.75rem] leading-none tracking-[0.3em] text-ink-wash">
          {number === undefined ? null : (
            <span aria-hidden="true" className="font-display tracking-normal">
              {number}
            </span>
          )}
          {heading}
        </h2>
      </div>
      <div className="px-6 py-[6vh] sm:px-8 sm:py-[7vh]">
        <div
          className={`${narrow ? narrowColumnClass : columnClass} flex flex-col gap-5`}
        >
          {aside === undefined ? null : (
            <div className="flex justify-end">{aside}</div>
          )}
          {children}
        </div>
      </div>
    </section>
  )
}
