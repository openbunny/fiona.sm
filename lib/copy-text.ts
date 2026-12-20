import type { CopyText } from "@openbunny/react"

export const copyText: CopyText = {
  caption: "Copy",
  copiedCaption: "Copied",
  failureHint: "Select the text and copy it by hand.",
}

export const copyCommandLabel = (command: string): string =>
  `Copy command: ${command}`
