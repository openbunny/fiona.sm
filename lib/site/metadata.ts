import type { Metadata, Viewport } from "next"

import { canary } from "@/lib/canary/canary"
import { appleSize, ink } from "@/lib/images/icon-files"
import { iconUrls } from "@/lib/images/icon-urls"
import { brandColors } from "@/lib/site/brand-colors"
import { absoluteUrl, site } from "@/lib/site/site"

export type ArticleSocialMetadata = {
  readonly publishedTime?: string
  readonly modifiedTime?: string
  readonly authors?: readonly string[]
}

type RouteSocialMetadata = {
  readonly title: string
  readonly description: string
  readonly path: string
  readonly twitterCard?: "summary" | "summary_large_image"
} & (
  | { readonly type: "website" }
  | ({ readonly type: "article" } & ArticleSocialMetadata)
)

export function citationMetadata({
  title,
  path,
  publishedOn,
}: {
  readonly title: string
  readonly path: string
  readonly publishedOn: string
}): Record<string, string> {
  const url = absoluteUrl(path)

  return {
    citation_title: title,
    citation_author: site.name,
    citation_publication_date: publishedOn.replaceAll("-", "/"),
    citation_fulltext_html_url: url,
    citation_public_url: url,
    citation_language: site.language,
    "DC.title": title,
    "DC.creator": site.name,
    "DC.date": publishedOn,
    "DC.identifier": url,
    "DC.language": site.language,
    "DC.format": "text/html",
    "DC.type": "Text",
  }
}

export function routeSocialMetadata(
  route: RouteSocialMetadata
): Pick<Metadata, "openGraph" | "twitter"> {
  const { title, description, path } = route
  const shared = {
    locale: site.locale,
    url: absoluteUrl(path),
    siteName: site.name,
    title,
    description,
  }

  return {
    openGraph:
      route.type === "article"
        ? {
            ...shared,
            type: "article",
            publishedTime: route.publishedTime,
            modifiedTime: route.modifiedTime,
            authors: route.authors && [...route.authors],
          }
        : { ...shared, type: "website" },
    twitter: {
      card: route.twitterCard ?? "summary_large_image",
      title,
      description,
    },
  }
}

export function routeMetadata({
  title,
  description,
  path,
  absoluteTitle,
  alternateTypes,
}: {
  readonly title: string
  readonly description: string
  readonly path: string
  readonly absoluteTitle?: string
  readonly alternateTypes?: Readonly<Record<string, string>>
}): Metadata {
  return {
    title: absoluteTitle === undefined ? title : { absolute: absoluteTitle },
    description,
    alternates:
      alternateTypes === undefined
        ? { canonical: path }
        : { canonical: path, types: { ...alternateTypes } },
    ...routeSocialMetadata({ title, description, path, type: "website" }),
  }
}

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    template: `%s · ${site.name}`,
    default: site.homeTitle,
  },
  description: site.description,
  applicationName: site.name,
  authors: [{ name: site.name, url: absoluteUrl("/cv") }],
  creator: site.name,
  publisher: site.name,
  keywords: [
    site.name,
    "Principal software engineer",
    "AI coding agents",
    "Security",
    "Agent infrastructure",
    "Distributed systems",
    "Go",
    "Rust",
    "Kubernetes",
  ],
  referrer: "no-referrer",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  alternates: {
    canonical: "/",
    types: {
      "application/pgp-keys": canary.publicKeyHref,
      "text/plain": canary.statementHref,
    },
  },
  robots: {
    index: true,
    follow: true,
    "max-snippet": -1,
    "max-image-preview": "large",
    "max-video-preview": -1,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
    },
  },
  openGraph: {
    type: "profile",
    locale: site.locale,
    url: site.url,
    siteName: site.name,
    title: site.homeTitle,
    description: site.description,
    firstName: site.name,
    lastName: "",
    emails: [canary.email],
  },
  twitter: {
    card: "summary_large_image",
    title: site.homeTitle,
    description: site.description,
  },
  icons: {
    icon: [{ url: iconUrls.svg, type: "image/svg+xml" }],
    apple: [{ url: iconUrls.apple, sizes: `${appleSize}x${appleSize}` }],
    other: [
      {
        rel: "mask-icon",
        url: iconUrls.safari,
        color: ink,
      },
    ],
  },
  other: {
    "pgp:fingerprint": canary.fingerprint,
  },
}

export const viewport: Viewport = {
  themeColor: brandColors.paper,
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
}
