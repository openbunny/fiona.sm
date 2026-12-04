import type { MetadataRoute } from "next"

import { site } from "@/lib/site/site"

export const dynamic = "force-static"

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      other: { "Content-Signal": "search=yes, ai-input=yes, ai-train=yes" },
    },
    sitemap: `${site.url}/sitemap.xml`,
  }
}
