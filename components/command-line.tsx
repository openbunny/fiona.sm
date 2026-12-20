import type { ReactElement } from "react"

import { CopyButton } from "@/components/copy-button"
import { ShellCommand } from "@/components/shell-command"
import { shellTokens } from "@/lib/shell/shell-tokens"

export function CommandLine({
  command,
}: {
  readonly command: string
}): ReactElement {
  return (
    <div className="flex items-center gap-3 border border-line px-4 py-2">
      <code className="flex min-w-0 flex-1 items-baseline gap-2 text-[0.9375rem] leading-[1.65] [overflow-wrap:anywhere] whitespace-break-spaces">
        <span aria-hidden="true" className="text-ink-mid select-none">
          $
        </span>
        <span className="min-w-0">
          <ShellCommand tokens={shellTokens(command)} />
        </span>
      </code>
      <CopyButton text={command} label={`Copy command: ${command}`} />
    </div>
  )
}
