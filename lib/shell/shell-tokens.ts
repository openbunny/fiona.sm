const pieces = /\s+|'[^']*'|"[^"]*"|[^\s'"]+/g
const whitespace = /^\s+$/u
const quoted = /^['"]/u
const flag = /^--?[a-z]/iu
const separators = ["|", "||", "&&", ";"]

export type ShellToken = {
  readonly kind: "cmd" | "flag" | "str" | "text" | "space"
  readonly text: string
}

export function shellTokens(command: string): ReadonlyArray<ShellToken> {
  const texts = command.match(pieces) ?? []
  if (texts.join("") !== command) {
    throw new Error(`Unbalanced quotes in command: ${command}`)
  }
  let atCommand = true
  return texts.map((text) => {
    if (whitespace.test(text)) {
      return { kind: "space", text }
    }
    const kind = atCommand
      ? "cmd"
      : quoted.test(text)
        ? "str"
        : flag.test(text)
          ? "flag"
          : "text"
    atCommand = separators.includes(text)
    return { kind, text }
  })
}
