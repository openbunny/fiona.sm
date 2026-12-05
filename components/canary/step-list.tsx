import type { CommandStep } from "@openbunny/react"
import type { ReactElement } from "react"

import { CommandLine } from "@/components/command-line"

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
    <ol data-commands="" className="flex flex-col gap-4">
      {steps.map((step, index) => (
        <li key={step.command} className="flex flex-col gap-1">
          <p className="flex items-baseline gap-3 font-display text-[0.92rem] leading-[1.6]">
            <span
              aria-hidden="true"
              className="shrink-0 font-mono text-[0.72rem] whitespace-nowrap text-muted"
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
      <h3 className="font-sc text-[0.92rem]">{title}</h3>
      {children}
    </div>
  )
}
