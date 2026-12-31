import { existsSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { dynamic, GET } from "@/app/llms.txt/route"
import { posts, postTextHref } from "@/lib/blog/posts"
import { canary } from "@/lib/canary/canary"
import { listCanaryArchives } from "@/lib/canary/canary-history"
import { loadAnchor } from "@/lib/pqc/anchor"
import { signingKeys } from "@/lib/pqc/signing-keys"
import { absoluteUrl } from "@/lib/site/site"

describe("/llms.txt", () => {
  it("is rendered once, at build time", () => {
    expect(dynamic).toBe("force-static")
  })

  it("has no committed copy under public/ to drift from the route or collide with it", () => {
    expect(existsSync(join(process.cwd(), "public/llms.txt"))).toBe(false)
  })

  it("serves plain text naming the current key, listed posts and every archived statement", async () => {
    const response = GET()
    const text = await response.text()

    expect(response.headers.get("content-type")).toBe(
      "text/plain; charset=utf-8"
    )
    expect(text).toContain(`- Fingerprint: ${canary.fingerprint}`)
    for (const key of signingKeys(loadAnchor().policy)) {
      expect(text).toContain(
        `- ${key.role.charAt(0).toUpperCase()}${key.role.slice(1)} key: ${key.algorithmName}, OpenPGP algorithm ${String(key.algorithm)}, fingerprint ${key.fingerprint}, certificate ${absoluteUrl(key.certificate)}`
      )
    }
    for (const post of posts) {
      const url = absoluteUrl(post.href)
      if (post.hidden) {
        expect(text).not.toContain(url)
        expect(text).not.toContain(absoluteUrl(postTextHref(post)))
      } else expect(text).toContain(`- [${post.title}](${url}): `)
    }
    for (const archive of listCanaryArchives()) {
      expect(text).toContain(absoluteUrl(archive.href))
    }
  })
})
