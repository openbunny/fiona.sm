import type { BlogPost } from "@/lib/blog/posts"
import { errorMessage } from "@/lib/error-message"
import { builtArticleText, hashArticleText } from "@/lib/manifest/article-hash"
import {
  articleProofDigest,
  articleProofHref,
  articleProofUrl,
} from "@/lib/manifest/article-proof"
import { canonicalArmor, verifyClearsignedSha512 } from "@/lib/openpgp-armor"
import { localSite } from "@/lib/pqc/site"
import { decodeUtf8 } from "@/lib/utf8"

export async function verifyHiddenArticle(
  post: BlogPost,
  buildOutputDir: string,
  articleTextDir: string,
  publicKey: string
): Promise<string | undefined> {
  const reader = localSite(articleTextDir)
  const path = articleProofHref(post)
  try {
    const proof = await reader.read(path.slice("/posts".length))
    if (proof === undefined) throw new Error("The signed proof is missing.")
    const raw = decodeUtf8(proof)
    const cleartext = await verifyClearsignedSha512(raw, publicKey)
    if ((await canonicalArmor(raw)) !== raw) {
      throw new Error("The signed proof is not in canonical OpenPGP armor.")
    }
    const digest = articleProofDigest(cleartext, articleProofUrl(post))
    const built = builtArticleText(buildOutputDir, post.slug)
    if (hashArticleText(built) !== digest) {
      throw new Error("The signed digest differs from the built article text.")
    }
    for (const file of [`/${post.slug}.txt`, `/${post.slug}/${digest}.txt`]) {
      const text = await reader.read(file)
      if (text === undefined || decodeUtf8(text) !== built) {
        throw new Error(
          `/posts${file} differs from the built article text or is missing.`
        )
      }
    }
    return undefined
  } catch (error) {
    return `${path}: ${errorMessage(error)} Prepare the reviewed article with bun run manifest sign-article.`
  }
}
