import type { ReactElement } from "react"

import { proseClass } from "@/components/prose"
import { formatShortDate } from "@/lib/iso-date"

export function CanaryFreshnessNotice({
  renewBy,
}: {
  readonly renewBy: string
}): ReactElement {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 bg-expired px-4 py-5 text-paper"
    >
      <p className="flex items-center gap-3 font-sc text-[0.8125rem] leading-[1.6]">
        <span aria-hidden="true" className="inline-block size-2.5 bg-paper" />
        Expired
      </p>
      <p className={proseClass}>
        This statement was due {formatShortDate(renewBy)} and has not been
        replaced, so it says nothing about today. A missed renewal is not proof
        of compromise: travel, illness, or a lost key will do it. Treat this
        page as out of date rather than as current assurance, and ask for a new
        signed statement.
      </p>
    </div>
  )
}
