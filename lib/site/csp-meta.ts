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
  const charset = /<meta charset="utf-8"\s*\/?>/iu.exec(html)
  if (charset === null) {
    throw new Error(
      'The page has no <meta charset="utf-8"> to place its CSP meta element after.'
    )
  }
  const at = charset.index + charset[0].length
  if (/<(?:script|style|link)[\s/>]/iu.test(html.slice(0, at))) {
    throw new Error(
      "A script, style or link element precedes the page's <meta charset>, outside the CSP meta element placed after it."
    )
  }
  const policy = withScriptHashes(headerScriptSrc(), inlineScriptHashes(html))
  return `${html.slice(0, at)}<meta http-equiv="Content-Security-Policy" content="${policy}">${html.slice(at)}`
}
