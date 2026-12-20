import type { ReactElement, ReactNode } from "react"

import { SunWavesMark } from "@/components/sun-waves-mark"

export function Notice({
  label,
  title,
  children,
  actions,
}: {
  readonly label: string
  readonly title: string
  readonly children: ReactNode
  readonly actions: ReactNode
}): ReactElement {
  return (
    <main
      id="main"
      className="flex min-h-svh flex-col items-center justify-center bg-paper px-6 py-[6vh] text-center sm:px-8"
    >
      <SunWavesMark className="mb-[clamp(28px,5vh,48px)] h-auto w-11" />
      <p className="label">{label}</p>
      <h1 className="mt-[clamp(18px,3vh,30px)] font-sc text-[clamp(1.375rem,3.4vw,2.125rem)] leading-[1.3] tracking-[0.15em] text-ink-deep sm:tracking-[0.2em]">
        {title}
      </h1>
      <p className="mt-8 max-w-[46ch] text-[1rem] leading-[1.9] text-ink sm:mt-10 sm:text-[1.125rem]">
        {children}
      </p>
      <div className="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-4 sm:mt-12">
        {actions}
      </div>
    </main>
  )
}

export function RetryButton({
  reset,
}: {
  readonly reset: () => void
}): ReactElement {
  return (
    <button
      type="button"
      onClick={() => {
        reset()
      }}
      className="action cursor-pointer bg-transparent"
    >
      Try again
    </button>
  )
}
