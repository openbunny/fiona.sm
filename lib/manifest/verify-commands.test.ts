import { describe, expect, it } from "vitest"

import {
  articleTextVerifySteps,
  manifestVerifyCommands,
  manifestVerifyNote,
  manifestVerifySteps,
} from "@/lib/manifest/verify-commands"

const fingerprint = "AE1B22CE50A9BF418806DB1D72068EC01B6A2CF8"

describe("manifestVerifyCommands", () => {
  it("emits import and verify commands for an https origin", () => {
    expect(manifestVerifyCommands("https://fiona.sm", fingerprint)).toEqual([
      'workdir="$(mktemp -d)" && cd "$workdir" && export GNUPGHOME="$workdir/gnupg" && mkdir -m 700 "$GNUPGHOME"',
      "curl -fsS --fail-early -O https://fiona.sm/fiona.asc -O https://fiona.sm/posts.asc",
      "gpg --import fiona.asc",
      `gpg --fingerprint ${fingerprint}`,
      `gpg --assert-signer ${fingerprint} --output posts.asc.unverified.txt --decrypt posts.asc && mv posts.asc.unverified.txt posts.asc.signed.txt`,
    ])
  })

  it("rejects a fingerprint that is not 40 hex characters", () => {
    expect(() => manifestVerifyCommands("https://fiona.sm", "nope")).toThrow(
      /Invalid fingerprint/
    )
  })

  it("rejects a non-https origin", () => {
    expect(() =>
      manifestVerifyCommands("http://fiona.sm", fingerprint)
    ).toThrow(/Invalid origin/)
  })
})

describe("manifestVerifyNote", () => {
  it("names the manifest, not the canary statement, as what the commands prove", () => {
    expect(manifestVerifyNote).toMatch(/only prove the manifest was signed/)
  })

  it("names an out-of-band source for the fingerprint", () => {
    expect(manifestVerifyNote).toMatch(/keys\.openpgp\.org/)
    expect(manifestVerifyNote).toMatch(/keyoxide\.org\/hkp\/mail@fiona\.sm/)
  })
})

describe("manifestVerifySteps", () => {
  it("pairs every verify command with the sentence that explains it", () => {
    const steps = manifestVerifySteps("https://fiona.sm", fingerprint)

    expect(steps.map((step) => step.command)).toEqual(
      manifestVerifyCommands("https://fiona.sm", fingerprint)
    )
    expect(steps.at(-1)?.comment).toContain(
      "good signature by exactly this key"
    )
    expect(steps.every((step) => step.comment.endsWith("."))).toBe(true)
  })
})

describe("articleTextVerifySteps", () => {
  it("fetches the slug's article text and checks it against the signed manifest's line for it", () => {
    const steps = articleTextVerifySteps(
      "https://fiona.sm",
      fingerprint,
      "tickerbox-cli"
    )

    expect(steps.map((step) => step.command)).toEqual([
      "curl -fsS -O https://fiona.sm/posts/tickerbox-cli.txt",
      "grep -E '^[0-9a-f]{64}  tickerbox-cli$' posts.asc.signed.txt | sed 's/$/.txt/' | shasum -a 256 -c",
    ])
    expect(steps.every((step) => step.comment.includes("tickerbox-cli"))).toBe(
      true
    )
    expect(steps.every((step) => step.comment.endsWith("."))).toBe(true)
  })

  it("rejects a fingerprint that is not 40 hex characters", () => {
    expect(() =>
      articleTextVerifySteps("https://fiona.sm", "nope", "tickerbox-cli")
    ).toThrow(/Invalid fingerprint/)
  })

  it("rejects a non-https origin", () => {
    expect(() =>
      articleTextVerifySteps("http://fiona.sm", fingerprint, "tickerbox-cli")
    ).toThrow(/Invalid origin/)
  })

  it("rejects a slug that is not lowercase kebab-case", () => {
    expect(() =>
      articleTextVerifySteps("https://fiona.sm", fingerprint, "Not Valid")
    ).toThrow(/Invalid slug/)
  })
})
