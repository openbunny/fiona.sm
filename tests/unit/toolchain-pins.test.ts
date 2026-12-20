import { readFileSync } from "node:fs"

import { describe, expect, it } from "vitest"

const flake = readFileSync("flake.nix", "utf8")
const manifest = JSON.parse(readFileSync("package.json", "utf8")) as {
  engines: { bun: string }
  packageManager: string
}
const browsers = JSON.parse(
  readFileSync("node_modules/playwright-core/browsers.json", "utf8")
) as {
  browsers: ReadonlyArray<{
    name: string
    revision: string
    browserVersion: string
  }>
}

function pinnedBunVersions(): string[] {
  return [...flake.matchAll(/bunReleases\."([^"]+)"\s*=/gu)].map(
    (match) => match[1] ?? ""
  )
}

function browserRevision(): string | undefined {
  return /chromium_headless_shell-(\d+)\s*=/u.exec(flake)?.[1]
}

const headlessShell = browsers.browsers.find(
  (browser) => browser.name === "chromium-headless-shell"
)

describe("flake.nix and package.json", () => {
  it("pins a release hash for the Bun version package.json requires", () => {
    expect(pinnedBunVersions()).toContain(manifest.engines.bun)
  })

  it("pins no release hash for a Bun version nothing requires", () => {
    expect(pinnedBunVersions()).toEqual([manifest.engines.bun])
  })

  it("names the same Bun version in packageManager", () => {
    expect(manifest.packageManager).toBe(`bun@${manifest.engines.bun}`)
  })
})

describe("flake.nix and the Playwright browser revision", () => {
  it("pins a headless shell at the revision playwright-core expects", () => {
    expect(headlessShell).toBeDefined()
    expect(browserRevision()).toBe(headlessShell?.revision)
  })

  it("downloads the browser version the revision names", () => {
    const block = /browserFor =[\s\S]*?pkgs\.linkFarm/u.exec(flake)?.[0] ?? ""
    const version = /version = "([0-9.]+)";/u.exec(block)?.[1]
    expect(version).toBe(headlessShell?.browserVersion)
  })

  it("fetches a hash for every system it builds on", () => {
    const block = /browserFor =[\s\S]*?pkgs\.linkFarm/u.exec(flake)?.[0] ?? ""
    expect(block).toMatch(/aarch64-darwin = "sha256-[^"]+"/u)
    expect(block).toMatch(/x86_64-linux = "sha256-[^"]+"/u)
  })
})
