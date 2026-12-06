// cspell:ignore fionapesch
import type { ReactElement, ReactNode } from "react"

import Link from "next/link"

import { JsonLd } from "@/components/json-ld"
import { Logo } from "@/components/logo"
import { MailLink } from "@/components/mail-link"
import { PageShell } from "@openbunny/react"
import { PathTrail, pathSegments } from "@/components/path-link"
import { SiteBar } from "@/components/site-bar"
import { SiteFooter } from "@/components/site-footer"
import { canary } from "@/lib/canary/canary"
import { fingerprintLines, fingerprintSpoken } from "@/lib/canary/fingerprint"
import { formatLongDate } from "@/lib/iso-date"
import { postsByNewest } from "@/lib/blog/posts"
import { loadAnchor } from "@/lib/pqc/anchor"
import { policyPath } from "@/lib/pqc/policy"
import { type SigningKey, signingKeys } from "@/lib/pqc/signing-keys"
import { linkLabel } from "@/lib/site/navigation"
import { homeJsonLd } from "@/lib/site/structured-data"

export default function Page(): ReactElement {
  const { policy } = loadAnchor()
  const keys = signingKeys(policy)
  const hasPolicy = policy.phase !== "legacy"
  const policyHref = policyPath(policy.epoch)
  const newestPost = postsByNewest()[0]

  return (
    <PageShell>
      <JsonLd data={homeJsonLd()} />
      {newestPost !== undefined ? (
        <div className="chip bg-sprout-fill/18.33 mb-4 w-full justify-center gap-x-2">
          <span>newest post</span>
          <PathTrail
            segments={pathSegments(newestPost.href)}
            linkClassName="link -my-1.5 inline-block py-1.5 no-underline hover:underline"
          />
          <span className="text-muted">
            · {formatLongDate(newestPost.date)}
          </span>
        </div>
      ) : null}
      <SiteBar route="/" />
      <header className="mt-6 flex items-center gap-4 border-b border-line pb-2 sm:gap-6">
        <Logo className="w-32 shrink-0 translate-y-px sm:w-44 md:w-56" />
        <div className="flex min-w-0 flex-1 justify-center">
          <a href="/cv" className="hire-me-banner">
            <span className="hire-me-banner-text" data-shine="hire me">
              hire me
            </span>
          </a>
        </div>
      </header>
      <main id="main" className="mt-8 flex flex-col gap-10">
        <h1 className="font-display text-[clamp(2rem,9vw,3.25rem)] leading-[1.05]">
          {canary.displayName}
        </h1>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 font-mono text-[0.78rem] leading-[1.6]">
          <Row label="mail">
            <MailLink className="text-[0.78rem]" />
          </Row>
          <Row label="linkedin">
            <a
              href="https://www.linkedin.com/in/fionapesch/"
              className="link"
              rel="me"
            >
              linkedin.com/in/fionapesch
            </a>
          </Row>
          {hasPolicy ? (
            <Row label="policy">
              {policy.phase}, epoch {String(policy.epoch)},{" "}
              <a href={policyHref} className="link">
                {policyHref.slice(1)}
              </a>
            </Row>
          ) : null}
          {keys.map((key) => (
            <Row key={key.role} label={key.role}>
              <span className="block">
                {key.algorithmName},{" "}
                <a href={certificateHref(key)} className="link">
                  {key.role === "classical" ? (
                    canary.publicKeyHref.slice(1)
                  ) : (
                    <>
                      <span className="sr-only">{key.role}</span> certificate
                    </>
                  )}
                </a>
              </span>
              <span className="sr-only">
                {`fingerprint ${fingerprintSpoken(key.fingerprint)}`}
              </span>
              <span aria-hidden="true" className="block">
                {fingerprintLines(key.fingerprint).map((line, index) => (
                  <span key={line + String(index)} className="block">
                    {line}
                  </span>
                ))}
              </span>
            </Row>
          ))}
          <Row label="canary">
            <Link href="/canary" className="link no-underline">
              {linkLabel("/canary")}
            </Link>{" "}
            <span className="text-muted">
              — signed statement, renewed every 30 days
            </span>
          </Row>
        </dl>
      </main>
      <SiteFooter />
    </PageShell>
  )
}

function certificateHref(key: SigningKey): string {
  return key.role === "classical" ? canary.publicKeyHref : key.certificate
}

function Row({
  label,
  children,
}: {
  readonly label: string
  readonly children: ReactNode
}): ReactElement {
  return (
    <>
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </>
  )
}
