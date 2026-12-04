import type { ReactElement } from "react"

import { type JsonLdNode, serializeJsonLd } from "@/lib/site/structured-data"

export function JsonLd({ data }: { readonly data: JsonLdNode }): ReactElement {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  )
}
