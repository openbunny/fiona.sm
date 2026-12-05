import { match } from "path-to-regexp"

import { routeHeaders } from "@/lib/site/route-headers"
import { withScriptHashes } from "@/lib/site/inline-script-hashes"
import { securityHeaders } from "@/lib/site/security-headers"

const headerRuleLimit = 100
const headerLineLimit = 2000
const shareCardPath = /\/opengraph-image\/[0-9a-f]{128}$/u

export function cloudflareHeaders(
  assetPaths: readonly string[],
  scriptHashes: ReadonlyMap<string, readonly string[]> = new Map()
): string {
  if (assetPaths.length === 0) {
    throw new Error(
      "The static export contains no assets. Run `bun run build` before generating Cloudflare headers."
    )
  }

  const rules = routeHeaders.slice(1).map((rule) => ({
    matches: match<Record<string, string | string[]>>(rule.source),
    headers: rule.headers,
  }))
  const globalHeaders = [
    ...securityHeaders,
    {
      key: "Cache-Control",
      value: "public, max-age=0, must-revalidate",
    },
  ]
  const routeHeadersFor = (path: string): Map<string, string> => {
    const headers = new Map<string, string>()
    for (const rule of rules) {
      const matched = rule.matches(path)
      if (!matched) continue
      const params = new Map(Object.entries(matched.params))
      const resolve = (value: string): string =>
        value.replaceAll(/:([A-Za-z_]\w*)/gu, (placeholder, name: string) => {
          const param = params.get(name)
          if (param === undefined) return placeholder
          return Array.isArray(param) ? param.join("/") : param
        })
      for (const { key, value } of rule.headers) {
        headers.set(key, resolve(value))
      }
    }
    return headers
  }
  const headerLines = (headers: Iterable<readonly [string, string]>): string =>
    [...headers].map(([key, value]) => `  ${key}: ${value}`).join("\n")
  const csp = "Content-Security-Policy"
  const defaultCsp = globalHeaders.find(({ key }) => key === csp)?.value ?? ""
  const hashedCsp = (headers: Map<string, string>, html: string) => {
    const policy = headers.get(csp)
    const hashes = scriptHashes.get(html)
    if (policy && hashes) headers.set(csp, withScriptHashes(policy, hashes))
  }
  if (scriptHashes.size > 0 && !scriptHashes.has("/404.html")) {
    throw new Error(
      "The static export has no 404.html; missing paths inherit its script hashes, so the default rule cannot be written."
    )
  }
  const defaultHeaders = new Map(
    globalHeaders.map(({ key, value }) => [key, value] as const)
  )
  hashedCsp(defaultHeaders, "/404.html")
  const globalLines = headerLines(defaultHeaders)
  const rootHeaders = new Map(
    globalHeaders.map(({ key, value }) => [key, value] as const)
  )
  for (const [key, value] of routeHeadersFor("/")) rootHeaders.set(key, value)
  hashedCsp(rootHeaders, "/index.html")
  const blocks = [
    `/*/\n${globalLines}`,
    `/*:rest\n${globalLines}`,
    `/\n${headerLines(rootHeaders)}`,
    "/_next/static/*\n  ! Cache-Control\n  Cache-Control: public, max-age=31536000, immutable",
    `/crypto/*\n${[...routeHeadersFor("/crypto/policy/0.json")]
      .flatMap(([key, value]) => [`  ! ${key}`, `  ${key}: ${value}`])
      .join("\n")}`,
  ]

  for (const assetPath of [...new Set(assetPaths)].sort()) {
    const path =
      assetPath === "/index.html" ? "/" : assetPath.replace(/\.html$/u, "")
    if (path === "/") continue
    const headers = routeHeadersFor(path)
    if (shareCardPath.test(path)) {
      headers.set("Content-Type", "image/png")
      headers.set("Cache-Control", "public, max-age=31536000, immutable")
    }
    if (path.startsWith("/_next/static/") || path.startsWith("/crypto/"))
      continue
    if (scriptHashes.has(assetPath)) {
      headers.set(csp, headers.get(csp) ?? defaultCsp)
      hashedCsp(headers, assetPath)
    }
    if (headers.size === 0) continue
    const lines = [...headers].flatMap(([key, value]) => [
      `  ! ${key}`,
      `  ${key}: ${value}`,
    ])
    blocks.push(`${path}\n${lines.join("\n")}`)
  }

  if (blocks.length > headerRuleLimit) {
    throw new Error(
      `Cloudflare headers require ${blocks.length} rules; the limit is ${headerRuleLimit}. Reduce the rule count before deployment.`
    )
  }
  const output = blocks.join("\n\n") + "\n"
  if (output.split("\n").some((line) => line.length > headerLineLimit)) {
    throw new Error(
      `A Cloudflare header line exceeds ${headerLineLimit} characters. Shorten the policy before deployment.`
    )
  }
  return output
}
