import { writeFileSync } from "node:fs"
import { join } from "node:path"

import { cloudflareHeaders } from "@/lib/site/cloudflare-headers"

writeFileSync(join("out", "_headers"), cloudflareHeaders())
