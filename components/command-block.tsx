"use client"

import type { CommandStep } from "@openbunny/react"
import type { ReactElement, ReactNode } from "react"

import { BandSection } from "@/components/band-section"
import { CommandLine } from "@/components/command-line"
import { CopyButton } from "@/components/copy-button"
import { proseClass } from "@/components/prose"

export function CommandBlock({
  id,
  number,
  title,
  steps,
  note,
  copyAll = false,
  lead,
}: {
  readonly id: string
  readonly number: string
  readonly title: string
  readonly steps: ReadonlyArray<CommandStep>
  readonly note?: string
  readonly copyAll?: boolean
  readonly lead?: ReactNode
}): ReactElement {
  return (
    <BandSection
      id={id}
      number={number}
      heading={title}
      aside={
        copyAll ? (
          <CopyButton
            text={steps.map((step) => step.command).join(" &&\n")}
            label={`Copy all ${title} commands`}
            caption="Copy all"
          />
        ) : undefined
      }
    >
      {lead}
      <ol className="flex flex-col gap-6">
        {steps.map((step, index) => (
          <li key={step.command} className="flex flex-col gap-2">
            <p className={`flex items-baseline gap-3 ${proseClass}`}>
              <span
                aria-hidden="true"
                className="shrink-0 font-mono text-[0.875rem] whitespace-nowrap text-ink-mid"
              >
                {number}.{index + 1}
              </span>
              {step.comment}
            </p>
            <CommandLine command={step.command} />
          </li>
        ))}
      </ol>
      {note === undefined ? null : (
        <p className={`${proseClass} text-ink-mid`}>{note}</p>
      )}
    </BandSection>
  )
}
