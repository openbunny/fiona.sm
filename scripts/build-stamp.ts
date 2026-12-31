import { buildStampPath, writeBuildStamp } from "@/lib/build/build-stamp"

import { excludeHiddenSsgRoutes } from "@/lib/site/hidden-article-export"

excludeHiddenSsgRoutes("out")

const { digest } = writeBuildStamp(process.cwd())
process.stdout.write(`${buildStampPath} ${digest}\n`)
