import type { ReactElement, ReactNode } from "react"

import { SiteBar } from "@/components/site-bar"
import { SiteFooter } from "@/components/site-footer"

export function SiteFrame({
  route,
  children,
}: {
  readonly route: string
  readonly children: ReactNode
}): ReactElement {
  return (
    <div className="flex min-h-svh flex-col">
      <SiteBar route={route} />
      <main id="main" className="flex flex-1 flex-col">
        {children}
      </main>
      <SiteFooter />
    </div>
  )
}
