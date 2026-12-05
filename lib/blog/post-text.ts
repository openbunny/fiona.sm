import { readFileSync } from "node:fs"
import { join } from "node:path"

import { type BlogPost, postTextHref } from "@/lib/blog/posts"

export function readPostText(post: BlogPost): string {
  return readFileSync(join(process.cwd(), "public", postTextHref(post)), "utf8")
}
