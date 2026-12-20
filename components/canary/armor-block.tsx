import type { ReactElement } from "react"

import { BandSection } from "@/components/band-section"
import { CopyButton } from "@/components/copy-button"
import { canary } from "@/lib/canary/canary"
import { verifyClearsigned, verifiedPublicKeyArmor } from "@/lib/openpgp-armor"
import { isRelativeAssetPath } from "@/lib/site/site"

type ArmorBlockProps = {
  readonly id: string
  readonly number: string
  readonly title: string
  readonly armor: "clearsigned" | "public-key"
  readonly text: string
  readonly downloadHref?: string
  readonly wide?: boolean
}

export async function ArmorBlock({
  id,
  number,
  title,
  armor,
  text,
  downloadHref,
  wide = false,
}: ArmorBlockProps): Promise<ReactElement> {
  const verified =
    armor === "clearsigned"
      ? await verifyClearsigned(text, canary.publicKey)
      : await verifiedPublicKeyArmor(text)

  const linked =
    downloadHref !== undefined && isRelativeAssetPath(downloadHref)
      ? downloadHref
      : undefined

  const downloadLabel =
    armor === "clearsigned"
      ? "Download signed statement"
      : `Download ${title.toLowerCase()}`

  return (
    <BandSection
      id={id}
      number={number}
      heading={title}
      wide={wide}
      aside={
        <div className="flex items-center gap-4">
          <CopyButton
            text={verified}
            label={`Copy ${title.toLowerCase()}`}
            failureHint="Use the download link beside this button."
          />
          {linked === undefined ? null : (
            <a
              href={linked}
              download
              aria-label={downloadLabel}
              className="link font-sc text-[0.75rem]"
            >
              {armor === "clearsigned" ? "Download signed file" : "Download"}
            </a>
          )}
        </div>
      }
    >
      {linked === undefined ? null : (
        <p
          aria-hidden="true"
          className="-mb-2 font-mono text-[0.9375rem] text-ink-mid"
        >
          {linked.split("/").at(-1)}
        </p>
      )}
      <pre className="overflow-x-auto border border-line p-4 font-mono text-[0.875rem] leading-[1.6] whitespace-pre-wrap">
        {verified}
      </pre>
    </BandSection>
  )
}
