import type { Metadata } from "next"
import type { ReactElement } from "react"

import { CanaryPage } from "@/components/canary/canary-page"
import { canary } from "@/lib/canary/canary"
import { routeMetadata } from "@/lib/site/metadata"
import { site } from "@/lib/site/site"

const title = "canary"

export const metadata: Metadata = {
  ...routeMetadata({
    title,
    absoluteTitle: `${site.possessive} ${title}`,
    description: "a clearsigned statement, dated against a monero block.",
    path: "/canary",
    alternateTypes: {
      "text/plain": canary.statementHref,
      "application/pgp-keys": canary.publicKeyHref,
    },
  }),
  category: "security",
  keywords: ["pgp", "openpgp", "key canary", "warrant canary"],
}

export default function Page(): ReactElement {
  return <CanaryPage />
}
