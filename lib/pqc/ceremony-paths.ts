import { lstatSync, realpathSync } from "node:fs"
import { basename, dirname, join, relative, resolve, sep } from "node:path"

export function assertOwnedPublicSite(root: string, site: string) {
  const owned = join(realpathSync(root), "public")
  if (
    resolve(site) !== owned ||
    realpathSync(site) !== owned ||
    !lstatSync(owned).isDirectory()
  ) {
    throw new Error(
      "site writes require this checkout's canonical public directory"
    )
  }
}

export function assertPrivateStaging(root: string, staging: string) {
  const physical = join(realpathSync(dirname(staging)), basename(staging))
  const rel = relative(realpathSync(root), physical)
  if (rel !== ".." && !rel.startsWith(`..${sep}`)) {
    throw new Error("use a private staging directory outside the checkout")
  }
  if (lstatSync(physical, { throwIfNoEntry: false })?.isSymbolicLink()) {
    throw new Error("the staging directory is a symbolic link")
  }
}
