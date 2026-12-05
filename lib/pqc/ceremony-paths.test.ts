import { mkdir, mkdtemp, realpath, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { expect, it } from "vitest"

import {
  assertOwnedPublicSite,
  assertPrivateStaging,
} from "@/lib/pqc/ceremony-paths"

it("restricts writes to the checkout holding the signing lock", async () => {
  const work = await realpath(await mkdtemp(join(tmpdir(), "signing-paths-")))
  try {
    const root = join(work, "checkout")
    const site = join(root, "public")
    const other = join(work, "other")
    await mkdir(site, { recursive: true })
    await mkdir(other)
    expect(() => assertOwnedPublicSite(root, site)).not.toThrow()
    expect(() => assertOwnedPublicSite(root, other)).toThrow(
      /canonical public/u
    )
    expect(() => assertPrivateStaging(root, join(site, "staging"))).toThrow(
      /outside/u
    )
    expect(() =>
      assertPrivateStaging(root, join(work, "staging"))
    ).not.toThrow()
    await rm(site, { recursive: true })
    await symlink(other, site)
    expect(() => assertOwnedPublicSite(root, site)).toThrow(/canonical public/u)
    await symlink(root, join(work, "linked-staging"))
    expect(() =>
      assertPrivateStaging(root, join(work, "linked-staging"))
    ).toThrow(/symbolic link/u)
  } finally {
    await rm(work, { recursive: true, force: true })
  }
})
