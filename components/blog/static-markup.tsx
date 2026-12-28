import { createHash } from "node:crypto"
import type { ReactElement } from "react"

import { MarkupSlot } from "@/components/blog/markup-slot"
import { serverMarkup } from "@/components/blog/server-markup"

export function StaticMarkup({
  as,
  className,
  markup,
}: {
  readonly as: "div" | "span"
  readonly className: string
  readonly markup: string
}): ReactElement {
  const id = createHash("sha256")
    .update(markup)
    .digest("base64url")
    .slice(0, 12)
  serverMarkup().set(id, markup)
  return <MarkupSlot as={as} id={id} className={className} />
}
