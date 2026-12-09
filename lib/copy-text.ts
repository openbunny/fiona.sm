import type { CopyText } from "@openbunny/react"

export const copyText: CopyText = {
  caption: "copy",
  copiedCaption: "copied",
  failureHint: "select the text and copy by hand.",
}

export const copyCommandLabel = (command: string): string =>
  `copy command: ${command}`
