import { createHash } from "node:crypto"

import { JSDOM } from "jsdom"

const executableTypes = new Set([
  "",
  "module",
  "importmap",
  "speculationrules",
  "application/ecmascript",
  "application/javascript",
  "application/x-ecmascript",
  "application/x-javascript",
  "text/ecmascript",
  "text/javascript",
  "text/javascript1.0",
  "text/javascript1.1",
  "text/javascript1.2",
  "text/javascript1.3",
  "text/javascript1.4",
  "text/javascript1.5",
  "text/jscript",
  "text/livescript",
  "text/x-ecmascript",
  "text/x-javascript",
])

export function inlineScriptHashes(html: string): string[] {
  const { document } = new JSDOM(html).window
  const hashes = new Set<string>()
  for (const script of document.querySelectorAll("script:not([src])")) {
    const type =
      (script.getAttribute("type") ?? "").split(";")[0]?.trim().toLowerCase() ??
      ""
    if (!executableTypes.has(type)) continue
    const digest = createHash("sha256")
      .update(script.textContent, "utf8")
      .digest("base64")
    hashes.add(`'sha256-${digest}'`)
  }
  return [...hashes].sort()
}

export function withScriptHashes(
  csp: string,
  hashes: readonly string[]
): string {
  const result = csp
    .split("; ")
    .map((directive) => {
      if (!directive.startsWith("script-src ")) return directive
      return hashes.length === 0
        ? directive.replace(" 'unsafe-inline'", "")
        : directive.replace(
            "script-src 'self'",
            `script-src 'self' ${hashes.join(" ")}`
          )
    })
    .join("; ")

  if (hashes.length > 0) {
    const missing = hashes.filter((hash) => !result.includes(hash))
    if (missing.length > 0) {
      throw new Error(
        `withScriptHashes could not insert ${missing.join(", ")}; script-src no longer starts with 'self'`
      )
    }
  }

  return result
}
