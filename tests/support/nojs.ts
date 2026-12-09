import { postsLatestFirst } from "@/lib/blog/posts"
import { canary } from "@/lib/canary/canary"
import { listCanaryArchives } from "@/lib/canary/canary-history"
import { fingerprintRows } from "@/lib/canary/fingerprint"
import { proofOfDateCommands } from "@/lib/canary/proof-of-date"
import { verifyCommands } from "@/lib/canary/verify-commands"
import { daysUntil, formatLongDate, formatLongDateTime } from "@/lib/iso-date"
import { readManifestLookup } from "@/lib/manifest/manifest-lookup"
import { manifestSignedAt } from "@/lib/manifest/manifest-signed-at"
import { manifestStatusText } from "@/lib/manifest/manifest-status-text"
import {
  articleTextVerifySteps,
  manifestVerifyCommands,
} from "@/lib/manifest/verify-commands"
import { loadAnchor } from "@/lib/pqc/anchor"
import {
  postQuantumSigners,
  postQuantumVerifySteps,
} from "@/lib/pqc/artifact-signatures"
import { signingKeys } from "@/lib/pqc/signing-keys"
import { siteLastChangedAt } from "@/lib/site/commit-date"
import { isRelativeAssetPath } from "@/lib/site/site"

export const HIDDEN_ATTRIBUTE = /(?<!aria-)\bhidden[=\s>]/
export const INLINE_DISPLAY_NONE = /display:\s*none/

export function stripForNoScript(html: string): string {
  return html
    .replaceAll(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replaceAll(/<\/?noscript\b[^>]*>/gi, "")
}

export function unescapeHtml(html: string): string {
  return html
    .replaceAll("&quot;", '"')
    .replaceAll("&#x27;", "'")
    .replaceAll("&#x2F;", "/")
    .replaceAll("&gt;", ">")
    .replaceAll("&lt;", "<")
    .replaceAll("&amp;", "&")
}

export function visibleMarkup(html: string): string {
  return stripForNoScript(html)
    .replaceAll(/\bclass\s*=\s*(?:"[^"]*"|'[^']*')/gi, "")
    .replaceAll(/<div hidden="">(?:<!--\$-->|<!--\/\$-->)*<\/div>/g, "")
}

export function siteLastChangedLine(): string {
  return `site last changed ${formatLongDate(siteLastChangedAt().slice(0, 10))}`
}

export function homeNoJsCritical(): readonly string[] {
  return [
    canary.displayName,
    'href="/canary"',
    'href="/privacy"',
    `href="mailto:${canary.email}"`,
  ]
}

export function canaryNoJsCritical(): readonly string[] {
  const rows = fingerprintRows(canary.fingerprint)
  const anchor = loadAnchor()

  return [
    canary.displayName,
    canary.email,
    canary.algorithm.toLowerCase(),
    canary.fingerprint,
    rows.top,
    rows.bottom,
    ...signingKeys(anchor.policy).flatMap((key) => {
      const keyRows = fingerprintRows(key.fingerprint)
      return [key.algorithmName, keyRows.top, keyRows.bottom, key.fingerprint]
    }),
    anchor.sha256,
    ...anchor.policy.artifacts.map((artifact) => artifact.path),
    "without javascript the comparison does not run",
    "this page runs no verifier",
    formatLongDateTime(canary.signedAt),
    formatLongDate(canary.signedOn),
    formatLongDate(canary.renewBy),
    `${String(daysUntil(canary.renewBy, canary.signedOn))}-day window`,
    canary.moneroBlockHash,
    String(canary.moneroBlockHeight),
    canary.statementHref,
    canary.publicKeyHref,
    ...verifyCommands(canary.siteOrigin, canary.fingerprint),
    ...proofOfDateCommands(canary.moneroBlockHeight),
    ...listCanaryArchives()
      .filter((archive) => isRelativeAssetPath(archive.href))
      .map((archive) => formatLongDate(archive.signedOn)),
  ]
}

export async function verifyPostsNoJsCritical(): Promise<readonly string[]> {
  const examplePost = postsLatestFirst()[0]
  if (examplePost === undefined) {
    throw new Error("expected at least one published post for this test")
  }

  return [
    "manifest signed",
    formatLongDate((await manifestSignedAt()).slice(0, 10)),
    manifestStatusText(readManifestLookup()),
    ...manifestVerifyCommands(canary.siteOrigin, canary.fingerprint),
    ...articleTextVerifySteps(
      canary.siteOrigin,
      canary.fingerprint,
      examplePost.slug
    ).map((step) => step.command),
    ...postQuantumVerifySteps(
      canary.siteOrigin,
      canary.fingerprint,
      "/posts.asc",
      postQuantumSigners(loadAnchor().policy, "/posts.asc")
    ).map((step) => step.command),
  ]
}
