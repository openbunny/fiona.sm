import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { cloudflareHeaders } from "@/lib/site/cloudflare-headers"
import { inlineScriptHashes } from "@/lib/site/inline-script-hashes"

const directory = "out"
const assets = readdirSync(directory, { recursive: true, encoding: "utf8" })
  .filter((path) => !path.startsWith("_") || path.startsWith("_next/"))
  .filter((path) => statSync(join(directory, path)).isFile())
  .map((path) => `/${path}`)

const scriptHashes = new Map(
  assets
    .filter((path) => path.endsWith(".html"))
    .map((path) => [
      path,
      inlineScriptHashes(readFileSync(join(directory, path), "utf8")),
    ])
)

writeFileSync(
  join(directory, "_headers"),
  cloudflareHeaders(assets, scriptHashes)
)
