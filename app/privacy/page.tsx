import type { Metadata } from "next"
import { BandSection } from "@/components/band-section"
import type { ReactElement, ReactNode } from "react"

import { MailLink } from "@/components/mail-link"
import { PageTitle } from "@/components/page-title"
import { SiteFrame } from "@/components/site-frame"
import { siteLastChangedAt } from "@/lib/site/commit-date"
import { routeMetadata } from "@/lib/site/metadata"
import { proseClass } from "@/components/prose"

export const metadata: Metadata = routeMetadata({
  title: "Privacy",
  description: "What this site records about a visit.",
  path: "/privacy",
})

const sections = [
  "tracking",
  "hosting",
  "device",
  "contact",
  "javascript",
] as const

function number(id: (typeof sections)[number]): string {
  return String(sections.indexOf(id) + 1)
}

function PolicyParagraph({
  children,
}: {
  readonly children: ReactNode
}): ReactElement {
  return <p className={proseClass}>{children}</p>
}

function VendorLink({
  href,
  children,
}: {
  readonly href: string
  readonly children: ReactNode
}): ReactElement {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="link">
      {children}
    </a>
  )
}

export default function PrivacyPage(): ReactElement {
  const lastChangedAt = siteLastChangedAt()

  return (
    <SiteFrame route="/privacy">
      <PageTitle title="Privacy" lastChangedAt={lastChangedAt} />
      <BandSection id="tracking" number={number("tracking")} heading="Tracking">
        <PolicyParagraph>
          Cloudflare Web Analytics can record page views and browser performance
          measurements when enabled for this site. Its beacon loads from
          Cloudflare and sends reports to this site. Cloudflare says the beacon
          uses no cookies or browser storage; see its{" "}
          <VendorLink href="https://developers.cloudflare.com/speed/observatory/rum-beacon/#privacy-information">
            beacon privacy documentation
          </VendorLink>
          . Copy actions, citation clicks and reading progress are not reported.
        </PolicyParagraph>
      </BandSection>
      <BandSection
        id="hosting"
        number={number("hosting")}
        heading="Hosting and transport"
      >
        <PolicyParagraph>
          This site is a Next.js static export hosted on Cloudflare. Responses
          carry a strict transport and framing policy: HSTS with subdomains and
          preload, framing denied, and a content policy that loads styles and
          fonts from this origin. Scripts come from this origin except the
          Cloudflare Web Analytics beacon at static.cloudflareinsights.com. Page
          scripts may connect to this origin only. Static artifacts carry public
          cache lifetimes. What the platform logs about the requests it serves,
          and how long it keeps those logs, is vendor-operated; see the{" "}
          <VendorLink href="https://www.cloudflare.com/privacypolicy/">
            Cloudflare privacy policy
          </VendorLink>
          .
        </PolicyParagraph>
      </BandSection>
      <BandSection
        id="device"
        number={number("device")}
        heading="On this device"
      >
        <PolicyParagraph>
          Copy buttons place the visible text on the clipboard through the
          browser clipboard call and keep nothing afterwards; that call runs
          only while JavaScript is executing. Nothing is stored in this browser,
          and these pages are drawn in one light scheme rather than following
          the system setting. The analytics beacon is the only off-origin
          script; it reports to this site. The Monero node and block explorer
          named in the verification steps are addresses to run commands against
          by hand, and this site never requests them.
        </PolicyParagraph>
      </BandSection>
      <BandSection id="contact" number={number("contact")} heading="Contact">
        <PolicyParagraph>
          Writing to this address opens the reader&apos;s own mail client;
          nothing on this site sees the message. The address is: <MailLink />
        </PolicyParagraph>
      </BandSection>
      <BandSection
        id="javascript"
        number={number("javascript")}
        heading="With JavaScript blocked"
      >
        <PolicyParagraph>
          Visitors who block JavaScript, such as Tor Browser&apos;s safest mode,
          are served the same document as everyone else; it has no separate
          no-script version, and renders complete without any script. Copy
          buttons and the analytics beacon require JavaScript to run, and
          nothing is stored.
        </PolicyParagraph>
      </BandSection>
    </SiteFrame>
  )
}
