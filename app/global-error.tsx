"use client"

import { useEffect } from "react"
import type { ReactElement } from "react"

import { fontClassName } from "@/app/fonts"
import { Notice, RetryButton } from "@/components/notice"
import { siteLanguage } from "@/lib/site/site-constants"

import "./globals.css"

export default function GlobalError({
  error,
  reset,
}: {
  readonly error: Error & { readonly digest?: string }
  readonly reset: () => void
}): ReactElement {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <html
      lang={siteLanguage}
      className={fontClassName}
      data-scroll-behavior="smooth"
    >
      <body>
        <Notice
          label="Error"
          title="The site failed to load"
          actions={
            <>
              <RetryButton reset={reset} />
              <a href="/" className="action">
                Return home
              </a>
            </>
          }
        >
          This is not a signature failure or an expired canary; it means the
          page itself broke. Check /canary directly, and verify any published
          statement against the key at /fiona.asc, not this page.
        </Notice>
      </body>
    </html>
  )
}
