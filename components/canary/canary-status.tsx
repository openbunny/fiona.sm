"use client"

import type { ReactElement } from "react"

import { CanaryFreshnessNotice } from "@/components/canary/canary-freshness"
import { proseClass } from "@/components/prose"
import { useCanaryFreshness } from "@/hooks/use-canary-freshness"
import { formatShortDate } from "@/lib/iso-date"

const FINGERPRINT_HEADING = "Key fingerprints"

function FingerprintSection({
  fingerprint,
}: {
  readonly fingerprint: ReactElement
}): ReactElement {
  return (
    <section>
      <h2 className="sr-only">{FINGERPRINT_HEADING}</h2>
      {fingerprint}
    </section>
  )
}

export function CanaryStatus({
  signedOn,
  renewBy,
  fingerprint,
}: {
  readonly signedOn: string
  readonly renewBy: string
  readonly fingerprint: ReactElement
}): ReactElement {
  const {
    today,
    freshness,
    signedOn: statedOn,
    renewBy: dueBy,
  } = useCanaryFreshness(signedOn, renewBy)

  if (freshness === "expired") {
    return (
      <div className="mb-10 flex flex-col gap-6">
        <CanaryFreshnessNotice freshness={freshness} renewBy={dueBy} />
        <p className={`${proseClass} text-muted`}>
          That date is read against the device clock. An incorrect device clock
          produces an incorrect due status, so compare the two dates against an
          independent clock.
        </p>
        <FingerprintSection fingerprint={fingerprint} />
      </div>
    )
  }

  return (
    <div className="mb-10 flex flex-col gap-6">
      <noscript>
        <div className="flex flex-col gap-3 bg-ink-deep px-4 py-5 text-paper">
          <p className="font-sc text-[0.8125rem] leading-[1.6]">
            Renew by {formatShortDate(dueBy)}
          </p>
          <p className={proseClass}>
            This page compares that date against the device clock in JavaScript,
            which is not running, so the comparison does not run here. Compare{" "}
            {formatShortDate(dueBy)} with today directly. If today is past{" "}
            {formatShortDate(dueBy)}, this statement has not been replaced on
            time. It then says nothing about today and should not be read as
            current assurance. A missed renewal is not proof of compromise, and
            it is not reassurance either.
          </p>
        </div>
      </noscript>
      <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-8 gap-y-3">
        <dt className="js-only label">Status</dt>
        <dd className="js-only font-mono text-[0.9375rem]">
          <span
            className="inline-flex items-center gap-2"
            data-state={freshness}
          >
            <span
              aria-hidden="true"
              className={
                freshness === "valid"
                  ? "inline-block size-2 bg-accent"
                  : "inline-block size-2 bg-line"
              }
            />
            <span
              className={
                freshness === "valid" ? "font-bold text-accent" : "text-ink"
              }
            >
              {freshness === "valid"
                ? "Current"
                : freshness === "unchecked"
                  ? "Not compared yet"
                  : "Unconfirmed"}
            </span>
          </span>
        </dd>
      </dl>
      <p
        data-clock={today === "" ? "static" : "visitor"}
        className={`${proseClass} text-muted`}
      >
        This statement must be replaced by {formatShortDate(dueBy)}. Compare
        that date with today.
        {freshness === "future" ? (
          <>
            {" "}
            This statement was signed on {formatShortDate(statedOn)}, a date
            this device&apos;s clock places in the future. Either that clock or
            the signing date is wrong; compare both dates against an independent
            clock.
          </>
        ) : null}
      </p>
      <FingerprintSection fingerprint={fingerprint} />
    </div>
  )
}
