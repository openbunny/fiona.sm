import type { ReactElement, ReactNode } from "react"

import { JsonLd } from "@/components/json-ld"
import { SiteBar } from "@/components/site-bar"
import { SiteFooter } from "@/components/site-footer"
import { breadcrumbJsonLd } from "@/lib/site/structured-data"

export function SiteFrame({
  route,
  children,
}: {
  readonly route: string
  readonly children: ReactNode
}): ReactElement {
  const breadcrumbs = breadcrumbJsonLd(route)
  return (
    <div className="flex min-h-svh flex-col">
      {breadcrumbs === null ? null : <JsonLd data={breadcrumbs} />}
      <SiteBar route={route} />
      <main id="main" className="flex flex-1 flex-col">
        {children}
      </main>
      <SiteFooter />
    </div>
  )
}
