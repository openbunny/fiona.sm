import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { type BlogPost, posts } from "@/lib/blog/posts"
import { errorMessage } from "@/lib/error-message"
import {
  articleProofHref,
  articleProofSignatureHref,
} from "@/lib/manifest/article-proof"
import { builtArticleText, hashArticleText } from "@/lib/manifest/article-hash"
import { manifestClearsignMarker } from "@/lib/manifest/manifest-lookup"
import {
  archivedArticleTextPath,
  articleTextPath,
  defaultArticleTextDir,
} from "@/lib/manifest/manifest-paths"
import {
  buildManifestText,
  parseManifestEntries,
  parseManifestFingerprint,
} from "@/lib/manifest/manifest-text"
import {
  asClearsignedBody,
  fingerprintFromPublicKey,
  verifyClearsignedSha512,
} from "@/lib/openpgp-armor"

type PostDriftState =
  "matching" | "differing" | "missingFromManifest" | "orphanInManifest"

type ArticleTextDriftState = "ok" | "missing" | "stale"

type ArchiveDriftState = "ok" | "missing"

export type PostDrift = {
  readonly slug: string
  readonly state: PostDriftState
  readonly manifestHash?: string
  readonly builtHash?: string
  readonly articleText?: ArticleTextDriftState
  readonly archive?: ArchiveDriftState
}

export type ManifestGateState =
  | { readonly kind: "manifestMissing" }
  | { readonly kind: "manifestUnsigned" }
  | { readonly kind: "signatureInvalid"; readonly detail: string }
  | { readonly kind: "noPublishedPosts" }
  | {
      readonly kind: "verified"
      readonly drift: readonly PostDrift[]
      readonly strayArticleTextEntries: readonly string[]
      readonly corruptArchiveFiles: readonly string[]
    }

export type ManifestGateOptions = {
  readonly manifestPath: string
  readonly publicKeyArmor: string
  readonly expectedFingerprint: string
  readonly buildOutputDir: string
  readonly articleTextDir?: string
  readonly publishedSlugs?: readonly string[]
  readonly hiddenPosts?: readonly BlogPost[]
}

function evaluateArticleText(
  articleTextDir: string,
  slug: string,
  builtText: string,
  manifestHash: string
): ArticleTextDriftState {
  const path = articleTextPath(articleTextDir, slug)
  if (!existsSync(path)) {
    return "missing"
  }

  const committed = readFileSync(path, "utf8")
  if (committed !== builtText) {
    return "stale"
  }

  return hashArticleText(committed) === manifestHash ? "ok" : "stale"
}

function evaluateArchive(
  articleTextDir: string,
  slug: string,
  manifestHash: string
): ArchiveDriftState {
  return existsSync(archivedArticleTextPath(articleTextDir, slug, manifestHash))
    ? "ok"
    : "missing"
}

const archivedRevisionName = /^[0-9a-f]{64}\.txt$/

type ArticleTextTree = {
  readonly strayEntries: readonly string[]
  readonly corruptArchiveFiles: readonly string[]
}

function inspectArticleTextTree(
  articleTextDir: string,
  publishedSlugs: ReadonlySet<string>,
  proofFiles: ReadonlySet<string>
): ArticleTextTree {
  const stray: string[] = []
  const corrupt: string[] = []

  const entries = existsSync(articleTextDir)
    ? readdirSync(articleTextDir, { withFileTypes: true })
    : []
  for (const entry of entries) {
    const path = join(articleTextDir, entry.name)

    if (entry.isDirectory()) {
      for (const revision of readdirSync(path, { withFileTypes: true })) {
        const revisionPath = join(path, revision.name)
        if (
          revision.isFile() &&
          proofFiles.has(`/posts/${entry.name}/${revision.name}`)
        )
          continue
        if (!revision.isFile() || !archivedRevisionName.test(revision.name)) {
          stray.push(revisionPath)
        } else if (
          `${hashArticleText(readFileSync(revisionPath, "utf8"))}.txt` !==
          revision.name
        ) {
          corrupt.push(revisionPath)
        }
      }
      continue
    }

    const isCurrentText =
      entry.isFile() &&
      entry.name.endsWith(".txt") &&
      publishedSlugs.has(entry.name.slice(0, -".txt".length))
    if (!isCurrentText) {
      stray.push(path)
    }
  }

  return { strayEntries: stray.sort(), corruptArchiveFiles: corrupt.sort() }
}

export async function evaluateManifestGate(
  options: ManifestGateOptions
): Promise<ManifestGateState> {
  if (!existsSync(options.manifestPath)) {
    return { kind: "manifestMissing" }
  }

  const raw = readFileSync(options.manifestPath, "utf8")
  if (!raw.trimStart().startsWith(manifestClearsignMarker)) {
    return { kind: "manifestUnsigned" }
  }

  let cleartext: string
  try {
    const keyFingerprint = await fingerprintFromPublicKey(
      options.publicKeyArmor
    )
    if (keyFingerprint !== options.expectedFingerprint.toUpperCase()) {
      return {
        kind: "signatureInvalid",
        detail: `The supplied public key has fingerprint ${keyFingerprint}, lib/canary/canary.ts declares ${options.expectedFingerprint}`,
      }
    }
    cleartext = await verifyClearsignedSha512(raw, options.publicKeyArmor)
  } catch (error) {
    return { kind: "signatureInvalid", detail: errorMessage(error) }
  }

  const fingerprintLines =
    cleartext.match(/^key fingerprint: .*$/gmu)?.length ?? 0
  if (fingerprintLines !== 1) {
    return {
      kind: "signatureInvalid",
      detail: `Manifest carries ${fingerprintLines} "key fingerprint:" lines, expected exactly one`,
    }
  }

  const manifestFingerprint = parseManifestFingerprint(cleartext)
  if (manifestFingerprint !== options.expectedFingerprint) {
    return {
      kind: "signatureInvalid",
      detail: `Manifest declares fingerprint ${manifestFingerprint}, lib/canary/canary.ts declares ${options.expectedFingerprint}`,
    }
  }

  const entries = parseManifestEntries(cleartext)
  const hidden = options.hiddenPosts ?? posts.filter((post) => post.hidden)
  if (
    hidden.length > 0 &&
    asClearsignedBody(cleartext) !==
      asClearsignedBody(
        buildManifestText({ fingerprint: manifestFingerprint, entries })
      )
  ) {
    return {
      kind: "signatureInvalid",
      detail:
        "The public manifest must contain only the generated listed-post entries and framing.",
    }
  }
  const manifestBySlug = new Map(
    entries.map((entry) => [entry.slug, entry.sha256])
  )
  const hiddenSlugs = new Set(hidden.map(({ slug }) => slug))
  const publishedSlugs = new Set(
    (options.publishedSlugs ?? posts.map((post) => post.slug)).filter(
      (slug) => !hiddenSlugs.has(slug)
    )
  )

  if (publishedSlugs.size === 0 && hidden.length === 0) {
    return { kind: "noPublishedPosts" }
  }

  const articleTextDir = options.articleTextDir ?? defaultArticleTextDir()
  const allSlugs = new Set([...manifestBySlug.keys(), ...publishedSlugs])

  const drift: PostDrift[] = []
  for (const slug of [...allSlugs].sort((a, b) => a.localeCompare(b))) {
    const manifestHash = manifestBySlug.get(slug)
    const isPublished = publishedSlugs.has(slug)

    if (manifestHash !== undefined && isPublished) {
      const builtText = builtArticleText(options.buildOutputDir, slug)
      const actual = hashArticleText(builtText)
      drift.push({
        slug,
        state: actual === manifestHash ? "matching" : "differing",
        manifestHash,
        builtHash: actual,
        articleText: evaluateArticleText(
          articleTextDir,
          slug,
          builtText,
          manifestHash
        ),
        archive: evaluateArchive(articleTextDir, slug, manifestHash),
      })
      continue
    }

    if (manifestHash === undefined && isPublished) {
      drift.push({ slug, state: "missingFromManifest" })
      continue
    }

    if (manifestHash !== undefined && !isPublished) {
      drift.push({ slug, state: "orphanInManifest", manifestHash })
    }
  }

  const proofFiles = new Set(
    hidden.flatMap((post) => [
      articleProofHref(post),
      articleProofSignatureHref(post, "composite"),
      articleProofSignatureHref(post, "hash-based"),
    ])
  )
  const tree = inspectArticleTextTree(
    articleTextDir,
    new Set([...publishedSlugs, ...hiddenSlugs]),
    proofFiles
  )
  return {
    kind: "verified",
    drift,
    strayArticleTextEntries: tree.strayEntries,
    corruptArchiveFiles: tree.corruptArchiveFiles,
  }
}
