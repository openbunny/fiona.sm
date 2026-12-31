import { posts } from "@/lib/blog/posts"
import { verifyHiddenArticle } from "@/lib/manifest/article-proof-gate"
import { defaultArticleTextDir } from "@/lib/manifest/manifest-paths"

import {
  evaluateManifestGate,
  type ManifestGateOptions,
} from "@/lib/manifest/manifest-gate"
import {
  manifestExitCode,
  manifestStateExitCode,
  manifestStateMessages,
} from "@/lib/manifest/manifest-report"

export type ManifestRunOptions = ManifestGateOptions & {
  readonly enforced: boolean
}

export type ManifestRunResult = {
  readonly exitCode: number
  readonly messages: readonly string[]
  readonly enforced: boolean
}

export async function runManifestGate(
  options: ManifestRunOptions
): Promise<ManifestRunResult> {
  const state = await evaluateManifestGate(options)
  const hidden = options.hiddenPosts ?? posts.filter((post) => post.hidden)
  const failures =
    state.kind === "verified"
      ? (
          await Promise.all(
            hidden.map((post) =>
              verifyHiddenArticle(
                post,
                options.buildOutputDir,
                options.articleTextDir ?? defaultArticleTextDir(),
                options.publicKeyArmor
              )
            )
          )
        ).filter((failure) => failure !== undefined)
      : []
  return {
    exitCode: options.enforced
      ? manifestStateExitCode(state) |
        (failures.length === 0 ? 0 : manifestExitCode.hiddenArticleProofInvalid)
      : manifestExitCode.clean,
    messages: [...manifestStateMessages(state), ...failures],
    enforced: options.enforced,
  }
}
