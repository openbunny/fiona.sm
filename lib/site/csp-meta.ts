import {
  inlineScriptHashes,
  withScriptHashes,
} from "@/lib/site/inline-script-hashes"
import { securityHeaders } from "@/lib/site/security-headers"

function headerScriptSrc(): string {
  const directive = /script-src [^;]*/u.exec(
    securityHeaders.find(({ key }) => key === "Content-Security-Policy")
      ?.value ?? ""
  )?.[0]
  if (directive === undefined) {
    throw new Error("The site CSP has no script-src to narrow per page.")
  }
  return directive
}

const metaPattern =
  /<meta http-equiv="Content-Security-Policy" content="([^"]*)">/u

export function cspMetaOf(html: string): string | undefined {
  return metaPattern.exec(html)?.[1]
}

export function withCspMeta(html: string): string {
  if (cspMetaOf(html) !== undefined) {
    throw new Error("The page already carries a CSP meta element.")
  }
  const head = html.search(/<head[\s>]/u)
  if (head === -1) {
    throw new Error("The page has no <head> to carry its CSP meta element.")
  }
  const policy = withScriptHashes(headerScriptSrc(), inlineScriptHashes(html))
  const at = html.indexOf(">", head) + 1
  return `${html.slice(0, at)}<meta http-equiv="Content-Security-Policy" content="${policy}">${html.slice(at)}`
}
