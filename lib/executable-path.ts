import { accessSync, constants, realpathSync, statSync } from "node:fs"
import { delimiter, isAbsolute, join, sep } from "node:path"

const resolved = new Map<string, string>()

function insideNodeModules(path: string): boolean {
  return path
    .split(sep)
    .some((segment) => segment.toLowerCase() === "node_modules")
}

function isExecutableFile(path: string): boolean {
  try {
    accessSync(path, constants.X_OK)
    return statSync(path).isFile()
  } catch {
    return false
  }
}

function search(name: string): string | undefined {
  if (isAbsolute(name)) return name
  if (name.includes(sep)) {
    throw new Error(`${name} must be an absolute path or a bare name`)
  }
  return (process.env["PATH"] ?? "")
    .split(delimiter)
    .filter((dir) => isAbsolute(dir) && !insideNodeModules(dir))
    .map((dir) => join(dir, name))
    .find(isExecutableFile)
}

export function executablePath(name: string): string {
  const cached = resolved.get(name)
  if (cached !== undefined) return cached

  const found = search(name)
  if (found === undefined || !isExecutableFile(found)) {
    throw Object.assign(
      new Error(`${name} is not an executable outside node_modules on PATH`),
      { code: "ENOENT" }
    )
  }
  const real = realpathSync(found)
  if (insideNodeModules(found) || insideNodeModules(real)) {
    throw new Error(`${name} resolves to ${real}, inside node_modules`)
  }
  resolved.set(name, found)
  return found
}
