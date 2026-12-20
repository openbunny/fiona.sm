import type { Metadata } from "next"
import Link from "next/link"
import type { ReactElement } from "react"

import { Notice } from "@/components/notice"
import { routeSocialMetadata } from "@/lib/site/metadata"

const title = "Not found"
const description = "That path does not exist on this site."

const social = routeSocialMetadata({
  title,
  description,
  path: "/",
  type: "website",
  twitterCard: "summary",
})

export const metadata: Metadata = {
  title,
  description,
  robots: { index: false, follow: true },
  alternates: { canonical: null },
  openGraph: { ...social.openGraph, images: [] },
  twitter: { ...social.twitter, images: [] },
}

export default function NotFound(): ReactElement {
  return (
    <Notice
      label="404"
      title={title}
      actions={
        <Link href="/" className="action">
          Return home
        </Link>
      }
    >
      {description}
    </Notice>
  )
}
