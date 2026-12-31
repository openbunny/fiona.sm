import {
  archiveHref,
  type BlogPost,
  postTextHref,
  postsLatestFirst,
} from "@/lib/blog/posts"
import { capitalized } from "@/lib/capitalized"
import type { SigningKey } from "@/lib/pqc/signing-keys"
import { securityPolicyHref } from "@/lib/publish/security-policy"
import { securityTxtHref } from "@/lib/publish/security-txt"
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
  const url = (href: string): string => `${input.siteOrigin}${href}`
  const posts = postsLatestFirst(input.posts)
  const lines = [
    `# ${input.name}`,
    "",
    `> Personal site for ${input.name}, who works on AI coding agents and security, with a blog and a PGP key canary at ${url("/canary")}.`,
    "",
    `${input.name} publishes a key canary. Read the signed statement at ${input.statementHref} for its assertions and renewal date.`,
    "",
    `- Name: ${input.name}`,
    `- Email: ${input.email}`,
    `- Fingerprint: ${input.fingerprint}`,
    `- Key: ${input.algorithm}`,
    ...(input.signingKeys ?? []).map(
      (key) =>
        `- ${capitalized(key.role)} key: ${key.algorithmName}, OpenPGP algorithm ${String(key.algorithm)}, fingerprint ${key.fingerprint}, certificate ${url(key.certificate)}`
    ),
    "",
    "## Pages",
    "",
    `- [Home](${url("/")}): ${input.name}, with a link to the canary`,
    `- [CV](${url("/cv")}): curriculum vitae, with a PDF copy at ${url("/cv.pdf")}`,
    ...(posts.length > 0
      ? [
          `- [Blog](${url("/blog")}): posts, most recent first`,
          `- [Post verification](${url("/blog/verify-posts")}): what the post content manifest attests, and how to check it`,
          `- [Post content manifest](${url("/posts.asc")}): SHA-256 of each published post's normalized article text, paired with its slug`,
          `- [Every post in full](${url("/llms-full.txt")}): each post's URL, date, SHA-256 and article text in one file`,
        ]
      : []),
    `- [Canary](${url("/canary")}): key canary, signing key fingerprints, signed statement, public key`,
    `- [Privacy](${url("/privacy")}): what this site records about a visit, and what it does not`,
    ...(posts.length > 0
      ? [
          `- [Feed](${url(site.feedPath)}): Atom feed of posts, most recent first`,
        ]
      : []),
    `- [Public key](${url(input.publicKeyHref)}): classical site-signing certificate (${input.algorithm})`,
    `- [Signed statement](${url(input.statementHref)}): published clearsigned statement`,
    `- [Disclosure policy](${url(securityPolicyHref)}): where a vulnerability disclosure goes, what is in scope, and the rules`,
    `- [security.txt](${url(securityTxtHref)}): clearsigned RFC 9116 contact file, naming the disclosure policy above`,
    ...(input.correspondence
      ? [
          `- [Correspondence certificate](${url(input.correspondence.certificate)}): encryption for ${input.email}, primary fingerprint ${input.correspondence.fingerprint}`,
        ]
      : []),
    `- [Web key directory key](${url(wkdKeyHref(input.email))}): the correspondence certificate in binary form, for gpg --locate-keys ${input.email}`,
    `- [Web key directory policy](${url(wkdPolicyHref)}): the policy flags file the direct method requires`,
    ...(input.policyHref === undefined
      ? []
      : [
          `- [Post-quantum trust policy](${url(input.policyHref)}): the canary, post manifest and security.txt each require the classical, composite and hash-based signatures. Authentication and expiry are separate checks`,
        ]),
  ]

  if (posts.length > 0) {
    lines.push("", "## Posts", "")
    for (const post of posts) {
      const sha256 = input.digests?.get(post.slug)
      const citation =
        sha256 === undefined
          ? ""
          : `; SHA-256 ${sha256}, archived revision at ${url(archiveHref({ slug: post.slug, sha256 }))}`
      lines.push(
        `- [${post.title}](${url(post.href)}): ${post.description} Published ${post.date}; plain text at ${url(postTextHref(post))}${citation}`
      )
    }
  }

  if (input.archiveHrefs.length > 0) {
    lines.push("", "## Previous statements", "")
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
