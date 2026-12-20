import type { CommandStep } from "@/lib/content-types"
import type { ReactElement } from "react"

import { CommandLine } from "@/components/command-line"
import { proseClass } from "@/components/prose"

export function StepList({
  prefix,
  start,
  steps,
}: {
  readonly prefix: string
  readonly start: number
  readonly steps: ReadonlyArray<CommandStep>
}): ReactElement {
  return (
    <ol data-commands="" className="flex flex-col gap-6">
      {steps.map((step, index) => (
        <li key={step.command} className="flex flex-col gap-2">
          <p className={`flex items-baseline gap-3 ${proseClass}`}>
            <span
              aria-hidden="true"
              className="shrink-0 font-mono text-[0.875rem] whitespace-nowrap text-ink-mid"
            >
              {`${prefix}.${String(start + index)}`}
            </span>
            {step.comment}
          </p>
          <CommandLine command={step.command} />
        </li>
      ))}
    </ol>
  )
}

export function StepGroup({
  id,
  title,
  children,
}: {
  readonly id?: string
  readonly title: string
  readonly children: ReactElement | ReadonlyArray<ReactElement | null>
}): ReactElement {
  return (
    <div id={id} className="mt-6 flex scroll-mt-6 flex-col gap-3">
      <h3 className="font-sc text-[0.8125rem] leading-[1.6] text-ink-deep">
        {title}
      </h3>
      {children}
    </div>
  )
}
