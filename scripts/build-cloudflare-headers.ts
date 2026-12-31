import { writeFileSync } from "node:fs"
import { join } from "node:path"

import { cloudflareHeaders } from "@/lib/site/cloudflare-headers"
import { assertHiddenArticleSlugsAreScoped } from "@/lib/site/export-privacy"

import {
  assertHiddenArticlesAbsentFromManifest,
  hiddenArticleNoindexPaths,
} from "@/lib/site/hidden-article-export"

assertHiddenArticlesAbsentFromManifest("out")
await assertHiddenArticleSlugsAreScoped("out")

writeFileSync(
  join("out", "_headers"),
  cloudflareHeaders(hiddenArticleNoindexPaths("out"))
)
