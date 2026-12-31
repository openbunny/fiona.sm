import { realpath } from "node:fs/promises"
import { dirname, join } from "node:path"

import { builtArticleText, hashArticleText } from "@/lib/manifest/article-hash"
import {
  articleProofHref,
  articleProofStatement,
  articleProofUrl,
  requireHiddenPost,
} from "@/lib/manifest/article-proof"
import { defaultPublicKeyPath } from "@/lib/manifest/manifest-paths"
import { asClearsignedBody, verifyClearsignedBlock } from "@/lib/openpgp-armor"
import { sha256Hex } from "@/lib/pqc/policy"
import {
  cardSigningDeps,
  withLockedSigningContext,
  writeCardSignature,
} from "@/lib/renew/card-signing"
import { clearsignWithCard, type Logger } from "@/lib/renew/gpg-card"
import type { SigningOptions } from "@/lib/renew/signing-profile"

export async function signArticleProof(
  options: SigningOptions & {
    readonly slug: string
    readonly buildOutputDir: string
    readonly expectedSha256?: string | undefined
    readonly dryRun: boolean
    readonly logger: Logger
  }
): Promise<string> {
  const post = requireHiddenPost(options.slug)
  const initial = await cardSigningDeps.loadSigningContext(
    cardSigningDeps.root,
    options
  )
  const generate = (): string =>
    articleProofStatement(
      articleProofUrl(post),
      hashArticleText(builtArticleText(options.buildOutputDir, post.slug))
    )
  const plaintext = generate()
  if (options.dryRun) return plaintext
  if (sha256Hex(Buffer.from(plaintext, "utf8")) !== options.expectedSha256) {
    throw new Error(
      "Pass the SHA-256 of the reviewed article proof with --expected-sha256 before signing."
    )
  }

  return withLockedSigningContext(
    cardSigningDeps,
    options,
    initial,
    async (context) => {
      const href = articleProofHref(post)
      const outputPath = join(context.root, "public", href)
      const assertOutput = async () => {
        if ((await realpath(dirname(outputPath))) !== dirname(outputPath)) {
          throw new Error(
            `The proof's output directory must be inside the private checkout: ${outputPath}`
          )
        }
        if (generate() !== plaintext) {
          throw new Error(
            "The built article changed after the proof was reviewed."
          )
        }
      }
      await assertOutput()
      await writeCardSignature(
        {
          command: "manifest sign-article",
          outputPath,
          publicKeyPath: defaultPublicKeyPath(context.root),
          selection: options,
          logger: options.logger,
          sign: (key) =>
            clearsignWithCard(plaintext, key, href, options.logger),
          verify: verifyClearsignedBlock,
          accept: ({ cleartext }) => {
            if (asClearsignedBody(cleartext) !== asClearsignedBody(plaintext)) {
              throw new Error(
                "The cleartext proof differs from the reviewed article proof."
              )
            }
          },
          beforeWrite: assertOutput,
        },
        context,
        cardSigningDeps
      )
      return `Wrote ${outputPath}`
    }
  )
}
