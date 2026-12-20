import fc from "fast-check"
import { describe, expect, it } from "vitest"

import { collectViolations, violationMessage } from "@/lib/pinned-deps"

const sha = "0123456789abcdef0123456789abcdef01234567"

const exactVersion = fc
  .tuple(
    fc.integer({ min: 0, max: 99 }),
    fc.integer({ min: 0, max: 99 }),
    fc.integer({ min: 0, max: 99 })
  )
  .map(([major, minor, patch]) => `${major}.${minor}.${patch}`)

const softVersion = fc.oneof(
  fc.constant("*"),
  fc.constant("latest"),
  fc.constant("x"),
  fc.constant("latest.x"),
  exactVersion.map((version) => `^${version}`),
  exactVersion.map((version) => `~${version}`),
  exactVersion.map((version) => `>=${version}`),
  fc.tuple(exactVersion, exactVersion).map(([low, high]) => `${low} - ${high}`),
  fc.tuple(exactVersion, exactVersion).map(([low, high]) => `${low} || ${high}`)
)

function pinsAreClassified(exact: string, soft: string): boolean {
  const accepted = collectViolations({ dependencies: { a: exact } })
  const refused = collectViolations({ dependencies: { a: soft } })
  return (
    accepted.violations.length === 0 &&
    refused.violations.length === 1 &&
    refused.violations[0]?.version === soft
  )
}

function countsScannedFields(versions: ReadonlyArray<string>): boolean {
  const dependencies = Object.fromEntries(
    versions.map((version, index) => [`pkg-${String(index)}`, version])
  )
  return collectViolations({ dependencies }).fieldsScanned === 1
}

describe("collectViolations", () => {
  it.each([
    {
      name: "exact versions",
      manifest: {
        dependencies: { react: "19.2.8" },
        devDependencies: { typescript: "6.0.3" },
      },
      fieldsScanned: 2,
    },
    {
      name: "prerelease and build metadata",
      manifest: {
        dependencies: { next: "16.5.0-canary.3", tool: "1.0.0+build.7" },
      },
      fieldsScanned: 1,
    },
    {
      name: "a git+https GitHub URL pinned to a full commit SHA",
      manifest: {
        dependencies: {
          "with-suffix": `git+https://github.com/example/tool.git#${sha}`,
          "without-suffix": `git+https://github.com/example/tool#${sha}`,
        },
      },
      fieldsScanned: 1,
    },
    {
      name: "an npm: alias to an exact version",
      manifest: { dependencies: { aliased: "npm:real-package@1.2.3" } },
      fieldsScanned: 1,
    },
    {
      name: "exact overrides and resolutions, nested ones included",
      manifest: {
        dependencies: { react: "19.2.8" },
        overrides: {
          katex: "0.19.1",
          "minimatch@>=7": "11.0.10",
          parent: { ".": "1.0.0", child: "2.0.0" },
        },
        resolutions: { sharp: "0.35.6" },
      },
      fieldsScanned: 1,
    },
  ])("accepts $name", ({ manifest, fieldsScanned }) => {
    expect(collectViolations(manifest)).toEqual({
      violations: [],
      fieldsScanned,
    })
  })

  it.each([
    {
      name: "a caret, a tilde and a comparator",
      manifest: {
        devDependencies: {
          prettier: "^3.9.6",
          stylelint: "~17.15.0",
          typescript: ">=6.0.3",
        },
      },
      violations: [
        { field: "devDependencies", name: "prettier", version: "^3.9.6" },
        { field: "devDependencies", name: "stylelint", version: "~17.15.0" },
        { field: "devDependencies", name: "typescript", version: ">=6.0.3" },
      ],
    },
    {
      name: "a wildcard, an x-range, a union, a hyphen range and a dist-tag",
      manifest: {
        dependencies: {
          lodash: "*",
          react: "19.x",
          next: "16.4.0 || 16.5.0",
          zod: "4.0.0 - 4.6.7",
          openpgp: "latest",
        },
      },
      violations: [
        { field: "dependencies", name: "lodash", version: "*" },
        { field: "dependencies", name: "react", version: "19.x" },
        { field: "dependencies", name: "next", version: "16.4.0 || 16.5.0" },
        { field: "dependencies", name: "zod", version: "4.0.0 - 4.6.7" },
        { field: "dependencies", name: "openpgp", version: "latest" },
      ],
    },
    {
      name: "an npm: alias to a range",
      manifest: { optionalDependencies: { aliased: "npm:real@^1.2.3" } },
      violations: [
        {
          field: "optionalDependencies",
          name: "aliased",
          version: "npm:real@^1.2.3",
        },
      ],
    },
    {
      name: "a SHA-pinned git dependency on any other host or form",
      manifest: {
        peerDependencies: {
          "other-host": `git+https://example.com/example/tool.git#${sha}`,
          "lookalike-host": `git+https://github.com.example.com/example/tool.git#${sha}`,
          "with-userinfo": `git+https://user@github.com/example/tool.git#${sha}`,
          "plain-https": `https://github.com/example/tool.git#${sha}`,
          ssh: `git+ssh://git@github.com/example/tool.git#${sha}`,
          shorthand: `github:example/tool#${sha}`,
          "short-sha": "git+https://github.com/example/tool.git#0123456",
          branch: "git+https://github.com/example/tool.git#main",
        },
      },
      violations: [
        {
          field: "peerDependencies",
          name: "other-host",
          version: `git+https://example.com/example/tool.git#${sha}`,
        },
        {
          field: "peerDependencies",
          name: "lookalike-host",
          version: `git+https://github.com.example.com/example/tool.git#${sha}`,
        },
        {
          field: "peerDependencies",
          name: "with-userinfo",
          version: `git+https://user@github.com/example/tool.git#${sha}`,
        },
        {
          field: "peerDependencies",
          name: "plain-https",
          version: `https://github.com/example/tool.git#${sha}`,
        },
        {
          field: "peerDependencies",
          name: "ssh",
          version: `git+ssh://git@github.com/example/tool.git#${sha}`,
        },
        {
          field: "peerDependencies",
          name: "shorthand",
          version: `github:example/tool#${sha}`,
        },
        {
          field: "peerDependencies",
          name: "short-sha",
          version: "git+https://github.com/example/tool.git#0123456",
        },
        {
          field: "peerDependencies",
          name: "branch",
          version: "git+https://github.com/example/tool.git#main",
        },
      ],
    },
    {
      name: "a range or non-string anywhere in overrides or resolutions",
      manifest: {
        dependencies: { react: "19.2.8" },
        overrides: {
          katex: "^0.19.1",
          parent: { ".": "^1.0.0", child: { grandchild: "~2.0.0" } },
          reference: "$react",
          number: 1,
        },
        resolutions: { sharp: "latest" },
      },
      violations: [
        { field: "overrides", name: "katex", version: "^0.19.1" },
        { field: "overrides", name: "parent", version: "^1.0.0" },
        {
          field: "overrides",
          name: "parent > child > grandchild",
          version: "~2.0.0",
        },
        { field: "overrides", name: "reference", version: "$react" },
        { field: "overrides", name: "number", version: 1 },
        { field: "resolutions", name: "sharp", version: "latest" },
      ],
    },
  ])("rejects $name", ({ manifest, violations }) => {
    expect(collectViolations(manifest).violations).toEqual(violations)
  })

  it.each([
    { name: "no dependency field", manifest: { name: "empty" } },
    {
      name: "only empty dependency fields",
      manifest: { dependencies: {}, devDependencies: {} },
    },
    {
      name: "only overrides",
      manifest: { overrides: { katex: "0.19.1" } },
    },
    { name: "a JSON array", manifest: [] },
    { name: "JSON null", manifest: null },
  ])("scans no field for $name", ({ manifest }) => {
    expect(collectViolations(manifest)).toEqual({
      violations: [],
      fieldsScanned: 0,
    })
  })
})

describe("violationMessage", () => {
  it("names the field, package and JSON-quoted version", () => {
    const message = violationMessage({
      field: "overrides",
      name: "parent > child",
      version: "^1.0.0",
    })
    expect(message).toMatch(/^overrides pins parent > child to "\^1\.0\.0", /)
    expect(message).toContain("bun install --frozen-lockfile")
  })

  it("renders a non-string version as JSON", () => {
    expect(
      violationMessage({ field: "overrides", name: "number", version: 1 })
    ).toMatch(/^overrides pins number to 1, /)
  })
})

describe("collectViolations properties", () => {
  it("accepts every exact version and flags every soft one", () => {
    expect(() =>
      fc.assert(fc.property(exactVersion, softVersion, pinsAreClassified))
    ).not.toThrow()
  })

  it("counts each dependency field it scanned", () => {
    expect(() =>
      fc.assert(
        fc.property(
          fc.array(exactVersion, { minLength: 1, maxLength: 5 }),
          countsScannedFields
        )
      )
    ).not.toThrow()
  })
})
