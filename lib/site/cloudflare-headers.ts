import { routeHeaders, type RouteHeaderRule } from "@/lib/site/route-headers"
import { securityHeaders } from "@/lib/site/security-headers"
import { cacheImmutable, cacheRevalidate } from "@/lib/site/site-constants"

const headerRuleLimit = 100
const headerLineLimit = 2000

type Block = {
  readonly set: Map<string, string>
  readonly unset: Set<string>
}

const byteOrder = (left: string, right: string): number =>
  Buffer.compare(Buffer.from(left), Buffer.from(right))

export function cloudflareHeaders(
  noindexPaths: readonly string[] = []
): string {
  const globalHeaders = new Map<string, string>([
    ...securityHeaders.map(({ key, value }) => [key, value] as const),
    ["Cache-Control", cacheRevalidate],
  ])
  const blocks = new Map<string, Block>()
  const noindexRules: RouteHeaderRule[] = noindexPaths.map((source) => ({
    source,
    headers: [{ key: "X-Robots-Tag", value: "noindex" }],
  }))
  for (const rule of [...routeHeaders, ...noindexRules].filter(
    ({ source }) => source !== "/*"
  )) {
    if (rule.source.startsWith("/*")) {
      throw new Error(
        `${rule.source} would sort among the global rules; give it a literal first segment.`
      )
    }
    if ((rule.source.match(/\*/gu) ?? []).length > 1) {
      throw new Error(
        `${rule.source} has more than one splat, which Cloudflare drops silently.`
      )
    }
    const block = blocks.get(rule.source) ?? {
      set: new Map(),
      unset: new Set(),
    }
    for (const key of rule.unset ?? []) {
      block.unset.add(key)
      block.set.delete(key)
    }
    for (const { key, value } of rule.headers) block.set.set(key, value)
    blocks.set(rule.source, block)
  }

  const lines = (headers: Iterable<readonly [string, string]>): string[] =>
    [...headers].map(([key, value]) => `  ${key}: ${value}`)
  const globalLines = lines(globalHeaders).join("\n")
  const root = blocks.get("/")
  blocks.delete("/")
  const rootHeaders = new Map(globalHeaders)
  for (const key of root?.unset ?? []) rootHeaders.delete(key)
  for (const [key, value] of root?.set ?? []) rootHeaders.set(key, value)

  const output = [
    `/\n${lines(rootHeaders).join("\n")}`,
    `/*/\n${globalLines}`,
    `/*:rest\n${globalLines}`,
    ...[
      ...blocks,
      [
        "/_next/static/*",
        {
          set: new Map([["Cache-Control", cacheImmutable]]),
          unset: new Set<string>(),
        },
      ] as const,
    ]
      .sort(([left], [right]) => byteOrder(left, right))
      .map(([path, { set, unset }]) =>
        [
          path,
          ...[...new Set([...unset, ...set.keys()])].map((key) => `  ! ${key}`),
          ...lines(set),
        ].join("\n")
      ),
  ]

  if (output.length > headerRuleLimit) {
    throw new Error(
      `Cloudflare headers require ${output.length} rules; the limit is ${headerRuleLimit}. Reduce the rule count before deployment.`
    )
  }
  const file = output.join("\n\n") + "\n"
  if (file.split("\n").some((line) => line.length > headerLineLimit)) {
    throw new Error(
      `A Cloudflare header line exceeds ${headerLineLimit} characters. Shorten the policy before deployment.`
    )
  }
  return file
}
