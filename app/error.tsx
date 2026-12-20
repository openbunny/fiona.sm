"use client"

import Link from "next/link"
import { useEffect } from "react"
import type { ReactElement } from "react"

import { Notice } from "@/components/notice"

export default function Error({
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
    <Notice
      label="Error"
      title="This page failed to render"
      actions={
        <>
          <button
            type="button"
            onClick={() => {
              reset()
            }}
            className="action cursor-pointer bg-transparent"
          >
            Try again
          </button>
          <Link href="/" className="action">
            Return home
          </Link>
        </>
      }
    >
      This is a bug in this page. It is not a failed signature check and does
      not affect the canary&apos;s signature or freshness, which can be verified
      independently with the commands on the canary page.
    </Notice>
  )
}
