import type { ReactElement } from "react"

import Link from "next/link"

import { MailLink } from "@/components/mail-link"
import { SunWavesMark } from "@/components/sun-waves-mark"
import { canary } from "@/lib/canary/canary"
import { fingerprintRows } from "@/lib/canary/fingerprint"
import { commitHash, commitUrl } from "@/lib/site/commit-hash"

const footerLink = "link inline-block py-1 text-[0.9375rem]"

export function SiteFooter(): ReactElement {
  const hash = commitHash()
  const { top, bottom } = fingerprintRows(canary.fingerprint)

  return (
    <footer className="border-t border-line px-6 pt-[5vh] pb-[6vh] text-center sm:px-8">
      <SunWavesMark className="mx-auto h-auto w-11" />
      <p className="mt-6">
        <MailLink className="text-[1rem]" />
      </p>
      <p className="label mt-6">Fingerprint</p>
      <p className="mt-2 font-mono text-[0.875rem] leading-[1.6] text-ink-mid">
        <span className="block sm:mr-2 sm:inline">{top}</span>
        <span className="block sm:inline">{bottom}</span>
      </p>
      <p className="mt-6 flex flex-wrap items-baseline justify-center gap-x-8 gap-y-2">
        <Link href="/privacy" className={footerLink}>
          Privacy
        </Link>
        <a href={commitUrl()} className={footerLink}>
          <span className="sr-only">{`Build ${hash} on GitHub`}</span>
          <code aria-hidden="true">{hash}</code>
        </a>
      </p>
    </footer>
  )
}
