import type { ReactElement } from "react"

import type { ShellToken } from "@/lib/shell/shell-tokens"

const tokenClass: Record<ShellToken["kind"], string | undefined> = {
  cmd: "tok-cmd",
  flag: "tok-flag",
  str: "tok-str",
  text: undefined,
  space: undefined,
}

export function ShellCommand({
  tokens,
}: {
  readonly tokens: ReadonlyArray<ShellToken>
}): ReactElement {
  return (
    <>
      {tokens.map((token, index) => (
        <span key={index} className={tokenClass[token.kind]}>
          {token.text}
        </span>
      ))}
    </>
  )
}
