import type { ReactElement } from "react"

export function SkipLink(): ReactElement {
  return (
    <a
      href="#main"
      className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:border focus:border-line focus:bg-paper focus:px-3 focus:py-2 focus:font-sc focus:text-[0.75rem] focus:tracking-[0.18em] focus:text-ink-deep"
    >
      Skip to content
    </a>
  )
}
