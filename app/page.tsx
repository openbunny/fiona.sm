// cspell:ignore fionapesch
import type { ReactElement, ReactNode } from "react"

import Link from "next/link"

import { BandSection } from "@/components/band-section"
import { JsonLd } from "@/components/json-ld"
import { MailLink } from "@/components/mail-link"
import { PageHead } from "@/components/page-head"
import { SiteFrame } from "@/components/site-frame"
import { Seascape } from "@/components/seascape"
import { canary } from "@/lib/canary/canary"
import { fingerprintLines, fingerprintSpoken } from "@/lib/canary/fingerprint"
import { renewalWindowDays } from "@/lib/canary/renewal-progress"
import { loadAnchor } from "@/lib/pqc/anchor"
import { policyPath } from "@/lib/pqc/policy"
import { type SigningKey, signingKeys } from "@/lib/pqc/signing-keys"
import { homeJsonLd } from "@/lib/site/structured-data"

export default function Page(): ReactElement {
  const { policy } = loadAnchor()
  const keys = signingKeys(policy)
  const hasPolicy = policy.phase !== "legacy"
  const policyHref = policyPath(policy.epoch)

  return (
    <SiteFrame route="/">
      <JsonLd data={homeJsonLd()} />
      <PageHead
        eyebrow="Principal software engineer"
        title={canary.displayName}
        lead="Distributed systems, Go, Rust, cloud infrastructure and security."
        fullHeight
      >
        <Seascape className="mt-[clamp(44px,8vh,88px)] h-auto w-full max-w-[clamp(300px,30vw,400px)]" />
        <a href="/cv" className="action mt-10">
          Curriculum vitae
        </a>
      </PageHead>
      <BandSection heading="Keys">
        <dl className={rows}>
          {hasPolicy ? (
            <Row label="Policy">
              {capitalized(policy.phase)}, epoch {String(policy.epoch)},{" "}
              <a href={policyHref} className="link">
                <code>{policyHref.slice(1)}</code>
              </a>
            </Row>
          ) : null}
          {keys.map((key) => (
            <Row key={key.role} label={capitalized(key.role)}>
              <span className="block">
                {key.algorithmName},{" "}
                <a href={certificateHref(key)} className="link">
                  {key.role === "classical" ? (
                    <code>{canary.publicKeyHref.slice(1)}</code>
                  ) : (
                    <>
                      <span className="sr-only">{capitalized(key.role)}</span>{" "}
                      certificate
                    </>
                  )}
                </a>
              </span>
              <span className="sr-only">
                {`Fingerprint ${fingerprintSpoken(key.fingerprint)}`}
              </span>
              <span
                aria-hidden="true"
                className="block font-mono text-[0.9375rem] text-ink-mid"
              >
                {fingerprintLines(key.fingerprint).map((line, index) => (
                  <span key={line + String(index)} className="block">
                    {line}
                  </span>
                ))}
              </span>
            </Row>
          ))}
          <Row label="Canary">
            <Link href="/canary" className="link">
              Key canary
            </Link>
            <span className="text-ink-mid">
              {" "}
              — a signed statement, renewed at least every{" "}
              {renewalWindowDays(canary.signedOn, canary.renewBy)} days
            </span>
          </Row>
        </dl>
      </BandSection>
      <BandSection heading="Contact">
        <dl className={rows}>
          <Row label="Mail">
            <MailLink />
          </Row>
          <Row label="LinkedIn">
            <a
              href="https://www.linkedin.com/in/fionapesch/"
              className="link"
              rel="me"
            >
              linkedin.com/in/fionapesch
            </a>
          </Row>
        </dl>
      </BandSection>
    </SiteFrame>
  )
}

const rows =
  "grid grid-cols-1 gap-x-8 gap-y-2 text-[1rem] leading-[1.7] sm:grid-cols-[8rem_1fr] sm:gap-y-5 sm:text-[1.125rem]"

function capitalized(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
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
      <dt className="label mt-4 pt-1.5 sm:mt-0">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </>
  )
}
