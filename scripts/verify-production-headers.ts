import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  declaredHeaderNames,
  undeclaredHeaders,
} from "@/lib/site/production-headers"
import { siteOrigin } from "@/lib/site/site-constants"

const paths = [
  "/",
  "/cv.pdf",
  "/cv.pdf.asc",
  "/resume",
  "/feed.xml",
  "/llms.txt",
  "/vendor/pdf.worker.min.mjs",
  "/header-check-missing-path",
]

const declared = declaredHeaderNames(
  readFileSync(join("out", "_headers"), "utf8")
)
let measured = 0
let refused = false
for (const path of paths) {
  const response = await fetch(new URL(path, siteOrigin), {
    headers: { "cache-control": "no-cache" },
    credentials: "omit",
    redirect: "manual",
    signal: AbortSignal.timeout(20_000),
  })
  await response.body?.cancel()
  if (
    response.status === 403 &&
    response.headers.get("cf-mitigated") === "challenge"
  ) {
    process.stdout.write(
      `::warning::Cloudflare challenged the runner on ${path}; its headers were not checked\n`
    )
    continue
  }
  measured++
  const extra = undeclaredHeaders(response.headers, declared)
  if (extra.length > 0) {
    refused = true
    console.error(
      `::error::${siteOrigin}${path} sends ${extra.join(", ")}, which out/_headers does not declare; turn the zone feature off or declare the header in lib/site/security-headers.ts or lib/site/route-headers.ts`
    )
  }
}
if (measured === 0) {
  console.error(
    `::error::Cloudflare challenged every request, so no production header was checked`
  )
  process.exit(1)
}
if (refused) process.exit(1)
process.stdout.write(
  `${siteOrigin} sends only declared headers on ${measured} of ${paths.length} paths\n`
)
