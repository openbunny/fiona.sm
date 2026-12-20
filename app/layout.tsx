import type { ReactElement, ReactNode } from "react"

import { fontClassName } from "@/app/fonts"
import { SkipLink } from "@/components/skip-link"
import { site } from "@/lib/site/site"

import "./globals.css"

export { metadata, viewport } from "@/lib/site/metadata"

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode
}>): ReactElement {
  return (
    <html
      lang={site.language}
      className={fontClassName}
      data-scroll-behavior="smooth"
    >
      <body>
        <noscript>
          <link rel="stylesheet" href="/nojs.css" />
        </noscript>
        <link
          rel="alternate"
          type="application/atom+xml"
          title={`${site.name}'s posts`}
          href={site.feedPath}
        />
        <SkipLink />
        {children}
      </body>
    </html>
  )
}
