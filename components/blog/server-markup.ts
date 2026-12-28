const key = Symbol.for("fiona.sm/server-markup")

type Store = { [key]?: Map<string, string> }

export function serverMarkup(): Map<string, string> {
  return ((globalThis as Store)[key] ??= new Map())
}
