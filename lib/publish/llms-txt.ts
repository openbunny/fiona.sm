import { type BlogPost, postTextHref, postsLatestFirst } from "@/lib/blog/posts"
import type { SigningKey } from "@/lib/pqc/signing-keys"
import { securityPolicyHref } from "@/lib/publish/security-policy"
import { securityTxtHref } from "@/lib/publish/security-txt"
import { joinOrigin } from "@/lib/publish/url"
import { wkdKeyHref, wkdPolicyHref } from "@/lib/publish/wkd"
import { site } from "@/lib/site/site"

export type LlmsTxtInput = {
  readonly name: string
  readonly email: string
  readonly fingerprint: string
  readonly algorithm: string
  readonly siteOrigin: string
  readonly publicKeyHref: string
  readonly statementHref: string
  readonly archiveHrefs: ReadonlyArray<string>
  readonly posts: readonly BlogPost[]
  readonly digests?: ReadonlyMap<string, string>
  readonly correspondence?:
    { readonly fingerprint: string; readonly certificate: string } | undefined
  readonly policyHref?: string | undefined
  readonly signingKeys?: ReadonlyArray<SigningKey>
}

export function buildLlmsTxt(input: LlmsTxtInput): string {
  const url = (href: string): string => joinOrigin(input.siteOrigin, href)
  const { posts } = input
  const lines = [
    `# ${input.name}`,
    "",
    `> personal site for ${input.name}, with a blog and a pgp key canary at ${url("/canary")}.`,
    "",
    `${input.name} publishes a key canary. read the signed statement at ${input.statementHref} for its assertions and renewal date.`,
    "",
    `- name: ${input.name}`,
    `- email: ${input.email}`,
    `- fingerprint: ${input.fingerprint}`,
    `- key: ${input.algorithm}`,
    ...(input.signingKeys ?? []).map(
      (key) =>
        `- ${key.role} key: ${key.algorithmName}, openpgp algorithm ${String(key.algorithm)}, fingerprint ${key.fingerprint}, certificate ${url(key.certificate)}`
    ),
    "",
    "## pages",
    "",
    `- [home](${url("/")}): ${input.name}, with a link to the canary`,
    `- [cv](${url("/cv")}): curriculum vitae, with a pdf copy at ${url("/cv.pdf")}`,
    ...(posts.length > 0
      ? [
          `- [blog](${url("/blog")}): posts, most recent first`,
          `- [post verification](${url("/blog/verify-posts")}): what the post content manifest attests, and how to check it`,
          `- [post content manifest](${url("/posts.asc")}): sha-256 of each published post's normalised article text, paired with its slug`,
          `- [every post in full](${url("/llms-full.txt")}): each post's url, date, sha-256 and article text in one file`,
        ]
      : []),
    `- [canary](${url("/canary")}): key canary, signing key fingerprints, signed statement, public key`,
    `- [privacy](${url("/privacy")}): what this site records about a visit, and what it does not`,
    ...(posts.length > 0
      ? [
          `- [feed](${url(site.feedPath)}): atom feed of posts, most recent first`,
        ]
      : []),
    `- [public key](${url(input.publicKeyHref)}): classical site-signing certificate (${input.algorithm})`,
    `- [signed statement](${url(input.statementHref)}): published clearsigned statement`,
    `- [disclosure policy](${url(securityPolicyHref)}): where a vulnerability disclosure goes, what is in scope, and the rules`,
    `- [security.txt](${url(securityTxtHref)}): clearsigned rfc 9116 contact file, naming the disclosure policy above`,
    ...(input.correspondence
      ? [
          `- [correspondence certificate](${url(input.correspondence.certificate)}): encryption for ${input.email}, primary fingerprint ${input.correspondence.fingerprint}`,
        ]
      : []),
    `- [web key directory key](${url(wkdKeyHref(input.email))}): the correspondence certificate in binary form, for gpg --locate-keys ${input.email}`,
    `- [web key directory policy](${url(wkdPolicyHref)}): the policy flags file the direct method requires`,
    ...(input.policyHref === undefined
      ? []
      : [
          `- [post-quantum trust policy](${url(input.policyHref)}): the canary, post manifest and security.txt each require the classical, composite and hash-based signatures. authentication and expiry are separate checks`,
        ]),
  ]

  if (posts.length > 0) {
    lines.push("", "## posts", "")
    for (const post of postsLatestFirst(posts)) {
      const sha256 = input.digests?.get(post.slug)
      const citation =
        sha256 === undefined
          ? ""
          : `; sha-256 ${sha256}, archived revision at ${url(`/posts/${post.slug}/${sha256}.txt`)}`
      lines.push(
        `- [${post.title}](${url(post.href)}): ${post.description} published ${post.date}; plain text at ${url(postTextHref(post))}${citation}`
      )
    }
  }

  if (input.archiveHrefs.length > 0) {
    lines.push("", "## previous statements", "")
    const newestFirst = [...input.archiveHrefs].sort((left, right) =>
      right.localeCompare(left)
    )
    for (const href of newestFirst) {
      const date = href.replace("/canary/", "").replace(".asc", "")
      lines.push(`- [${date}](${url(href)}): statement signed on ${date}`)
    }
  }

  lines.push("")
  return lines.join("\n")
}
