import { constants } from "node:fs"
import { lstat, open, readdir } from "node:fs/promises"
import { join, relative, resolve } from "node:path"

import { type BlogPost, posts } from "@/lib/blog/posts"

const chunkBytes = 1024 * 1024

const refusedNames: ReadonlyArray<readonly [RegExp, string]> = [
  [
    /(?:\.(?:key|pem|p12|pfx|kdbx|sqlite|db|gpg|kbx|sec)|(?:^|\/)secring\.[^/]*)$/iu,
    "a key, certificate store or database file",
  ],
  [/(?:^|\/)\.env(?:$|\.)/u, "an environment file"],
  [/(?:^|\/)\.(?:git|svn|hg)(?:\/|$)/u, "version-control metadata"],
  [
    /(?:~|\.(?:bak|orig|rej|swp|swo|tmp|tmp-\d+|partial|prev))$/u,
    "an editor, backup or temporary file",
  ],
  [
    /(?:^|\/)(?:\.?staging-\d[^/]*|[^/]+\.work|\.pqc-resign-[^/]*|run\.[A-Za-z0-9]{6})(?:\/|$)/u,
    "a post-quantum ceremony staging, work or run path",
  ],
  [/\.(?:commands|lock)$/u, "a signing script or lock file"],
  [/(?:^|\/)\.DS_Store$/u, "a Finder metadata file"],
  [/\.map$/u, "a source map"],
  [/(?:^|\/)drafts?(?:\/|$)/u, "a draft"],
]

const dashes = "-".repeat(5)
const privateKey = ["PRIVATE", "KEY"].join(" ")

export function armorHeader(label: string): string {
  return `${dashes}BEGIN ${label}${dashes}`
}

const refusedContent: ReadonlyArray<readonly [string, string]> = [
  [armorHeader(`PGP ${privateKey} BLOCK`), "an OpenPGP private key"],
  [armorHeader(`OPENSSH ${privateKey}`), "an SSH private key"],
  [`${privateKey}${dashes}`, "a PEM private key"],
  ["drafts/blog/", "a reference to an unpublished draft"],
]

export type ExportProblem = {
  readonly path: string
  readonly reason: string
}

type Entry = { readonly path: string; readonly kind: "file" | "link" | "other" }

async function entries(root: string, dir = root): Promise<Entry[]> {
  const found: Entry[] = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    const path = relative(root, full)
    if (entry.isDirectory()) found.push(...(await entries(root, full)))
    else if (entry.isFile()) found.push({ path, kind: "file" })
    else if (entry.isSymbolicLink()) found.push({ path, kind: "link" })
    else found.push({ path, kind: "other" })
  }
  return found.sort((a, b) => (a.path < b.path ? -1 : 1))
}

async function contains(
  path: string,
  markers: readonly string[]
): Promise<string | undefined | false> {
  let handle
  try {
    handle = await open(
      path,
      constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK
    )
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ELOOP") return undefined
    throw error
  }
  try {
    if (!(await handle.stat()).isFile()) return undefined
    const overlap = Math.max(...markers.map((marker) => marker.length)) - 1
    const buffer = Buffer.alloc(chunkBytes)
    let carried = ""
    for (;;) {
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, null)
      if (bytesRead === 0) return false
      const window = carried + buffer.subarray(0, bytesRead).toString("latin1")
      const found = markers.find((marker) => window.includes(marker))
      if (found !== undefined) return found
      carried = window.slice(Math.max(0, window.length - overlap))
    }
  } finally {
    await handle.close()
  }
}

export async function exportPrivacyProblems(
  given: string
): Promise<ExportProblem[]> {
  const root = resolve(given)
  const top = await lstat(root)
  if (top.isSymbolicLink()) return [{ path: ".", reason: "a symbolic link" }]
  if (!top.isDirectory()) return [{ path: ".", reason: "not a directory" }]
  const problems: ExportProblem[] = []
  for (const { path, kind } of await entries(root)) {
    const named = refusedNames.find(([pattern]) => pattern.test(path))
    if (named) {
      problems.push({ path, reason: named[1] })
      continue
    }
    if (kind === "link") {
      problems.push({ path, reason: "a symbolic link" })
      continue
    }
    const found =
      kind === "file"
        ? await contains(
            join(root, path),
            refusedContent.map(([marker]) => marker)
          )
        : undefined
    if (found === undefined) {
      problems.push({ path, reason: "not a regular file" })
      continue
    }
    const marked = refusedContent.find(([marker]) => marker === found)
    if (marked) problems.push({ path, reason: marked[1] })
  }
  return problems
}

export async function assertHiddenArticleSlugsAreScoped(
  root: string,
  source: readonly BlogPost[] = posts
): Promise<void> {
  const hidden = source.filter((post) => post.hidden).map(({ slug }) => slug)
  if (hidden.length === 0) return

  for (const { path, kind } of await entries(root)) {
    if (kind !== "file" || path === "_headers") continue
    const outside = hidden.filter(
      (slug) =>
        path !== `blog/${slug}.html` &&
        path !== `blog/${slug}.txt` &&
        !path.startsWith(`blog/${slug}/`) &&
        path !== `posts/${slug}.txt` &&
        !path.startsWith(`posts/${slug}/`)
    )
    if (outside.length === 0) continue
    const disclosed =
      outside.find((slug) => path.includes(slug)) ??
      (await contains(join(root, path), outside))
    if (disclosed) {
      throw new Error(`${path} exposes the hidden article slug ${disclosed}.`)
    }
  }
}
