import type { CommandStep } from "@/lib/content-types"
import type { ReactElement, ReactNode } from "react"

import { BandSection } from "@/components/band-section"
import { proseClass } from "@/components/prose"
import { StepList } from "@/components/step-list"

export function CommandBlock({
  id,
  number,
  title,
  steps,
  note,
  lead,
  wide = false,
}: {
  readonly id: string
  readonly number: string
  readonly title: string
  readonly steps: ReadonlyArray<CommandStep>
  readonly note?: string
  readonly lead?: ReactNode
  readonly wide?: boolean
}): ReactElement {
  return (
    <BandSection id={id} number={number} heading={title} wide={wide}>
      {lead}
      <StepList prefix={number} start={1} steps={steps} />
      {note === undefined ? null : (
        <p className={`${proseClass} text-ink-mid`}>{note}</p>
      )}
    </BandSection>
  )
}
