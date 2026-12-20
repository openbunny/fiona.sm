"use client"

import type { ReactElement } from "react"
import { useEffect, useRef, useState } from "react"

type CopyState = "idle" | "copied" | "failed"

const DIM_MS = 450
const ANNOUNCE_MS = 1600
const DEFAULT_HINT = "Select the text and copy it by hand."

const buttonClass =
  "inline-flex min-h-6 cursor-pointer items-center justify-center border border-line bg-paper px-2.5 py-0.5 font-sc text-[0.75rem] leading-none tracking-[0.18em] text-ink hover:bg-paper-deep focus-visible:bg-paper-deep"

export function CopyButton({
  text,
  label,
  caption = "Copy",
  copiedCaption = "Copied",
  failureHint = DEFAULT_HINT,
}: {
  readonly text: string
  readonly label: string
  readonly caption?: string
  readonly copiedCaption?: string
  readonly failureHint?: string
}): ReactElement {
  const [state, setState] = useState<CopyState>("idle")
  const [dimmed, setDimmed] = useState(false)
  const resetRef = useRef<number | undefined>(undefined)
  const dimRef = useRef<number | undefined>(undefined)

  useEffect(
    () => () => {
      window.clearTimeout(resetRef.current)
      window.clearTimeout(dimRef.current)
    },
    []
  )

  async function copy(): Promise<void> {
    window.clearTimeout(resetRef.current)
    window.clearTimeout(dimRef.current)
    try {
      await navigator.clipboard.writeText(text)
    } catch (error) {
      console.error(
        "Copy failed:",
        error instanceof Error ? error.message : String(error)
      )
      setDimmed(false)
      setState("failed")
      return
    }
    setState("copied")
    setDimmed(true)
    dimRef.current = window.setTimeout(() => {
      setDimmed(false)
    }, DIM_MS)
    resetRef.current = window.setTimeout(() => {
      setState("idle")
    }, ANNOUNCE_MS)
  }

  return (
    <span className="js-only inline-flex flex-col items-end gap-1">
      <button
        type="button"
        aria-label={label}
        data-copied={dimmed ? "" : undefined}
        className={buttonClass}
        onClick={() => {
          void copy()
        }}
      >
        <span aria-hidden="true">{dimmed ? copiedCaption : caption}</span>
      </button>
      <span
        role="status"
        className={
          state === "failed"
            ? "max-w-64 text-right text-[0.75rem] leading-[1.5] text-ink-mid"
            : "sr-only"
        }
      >
        {state === "failed" ? `${label} failed. ${failureHint}` : ""}
      </span>
    </span>
  )
}
