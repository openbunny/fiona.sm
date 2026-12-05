import { mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs"

import { join } from "node:path"

import { Command } from "commander"
import { consola } from "consola"

import { canary } from "@/lib/canary/canary"
import { manifestEnforcementEnabled } from "@/lib/manifest/manifest-policy"
import { writeArticleTexts } from "@/lib/manifest/article-archive"
import { generateManifest } from "@/lib/manifest/manifest-generate"
import {
  defaultArticleTextDir,
  defaultBuildOutputDir,
  defaultManifestPath,
  defaultPublicKeyPath,
} from "@/lib/manifest/manifest-paths"
import { manifestProcessExitCode } from "@/lib/manifest/manifest-report"
import { runManifestGate } from "@/lib/manifest/manifest-run"
import { signManifest } from "@/lib/manifest/manifest-sign"
import {
  loadSigningContext,
  type SigningOptions,
} from "@/lib/renew/signing-profile"
import { withSigningLock } from "@/lib/renew/signing-lock"

const log = consola
  .create({ stdout: process.stderr, stderr: process.stderr })
  .withTag("manifest")

const program = new Command()
  .name("manifest")
  .description(
    "Generate and verify the clearsigned manifest attesting to built post content"
  )

function hasSelection(options: SigningOptions): boolean {
  return [
    options.candidateRoot,
    options.candidatePolicy,
    options.candidateSha256,
    options.signingSubkey,
  ].some((value) => value !== undefined)
}

const selectedCommand = (name: string) =>
  program
    .command(name)
    .option(
      "--candidate-root <dir>",
      "Private candidate checkout outside this source checkout"
    )
    .option("--candidate-policy <file>", "Canonical successor policy bytes")
    .option("--candidate-sha256 <hex>", "Reviewed candidate policy SHA-256")
    .option(
      "--signing-subkey <fingerprint>",
      "Full signing subkey fingerprint explicitly authorised by the policy"
    )

selectedCommand("generate")
  .description(
    "Hash every published post's built article text, write the unsigned manifest, and publish each post's normalised text"
  )
  .option("--manifest <path>", "Manifest output path")
  .option("--build-output <dir>", "Directory of built blog pages")
  .option(
    "--article-text-dir <dir>",
    "Directory to publish each post's normalised article text to, as <slug>.txt"
  )
  .action(
    async (
      options: SigningOptions & {
        manifest?: string
        buildOutput?: string
        articleTextDir?: string
      }
    ) => {
      try {
        const context = hasSelection(options)
          ? await loadSigningContext(process.cwd(), options)
          : undefined
        const candidate = options.candidateRoot !== undefined
        if (
          candidate &&
          (options.manifest !== undefined ||
            options.articleTextDir !== undefined)
        ) {
          throw new Error(
            "Candidate generation creates an exclusive manifest-review directory inside the candidate root. Omit output path overrides."
          )
        }
        await withSigningLock(context?.root ?? process.cwd(), async () => {
          const preview =
            candidate && context
              ? mkdtempSync(join(context.root, "manifest-review-"))
              : undefined
          const manifest = preview
            ? join(preview, "manifest.txt")
            : (options.manifest ?? defaultManifestPath())
          const articleTextDir = preview
            ? join(preview, "posts")
            : (options.articleTextDir ?? defaultArticleTextDir())
          const { manifestText, articleTexts } = generateManifest({
            fingerprint: context?.primary ?? canary.fingerprint,
            buildOutputDir:
              options.buildOutput ??
              defaultBuildOutputDir(candidate ? context?.root : undefined),
          })
          writeFileSync(manifest, manifestText, "utf8")
          log.success(`Wrote unsigned manifest to ${manifest}`)

          for (const write of writeArticleTexts(articleTextDir, articleTexts)) {
            log.success(`Wrote ${write.current}`)
            if (write.newlyArchived) log.success(`Archived ${write.archived}`)
            else log.info(`Kept ${write.archived}`)
          }
        })

        log.info(
          "The manifest is not signed, and the build fails without a signature."
        )
        log.info("Sign it with `bun run manifest sign`, which regenerates and")
        log.info("clearsigns in one step and overwrites the manifest file.")
        log.info(
          "The article text files above are not signed directly; `bun run manifest verify`"
        )
        log.info(
          "checks each one against the signed manifest and against a fresh build."
        )
      } catch (error) {
        log.error(error instanceof Error ? error.message : String(error))
        process.exit(1)
      }
    }
  )

selectedCommand("sign")
  .description(
    "Generate the manifest and clearsign it with the OpenPGP card in one step"
  )
  .option("--manifest <path>", "Manifest output path")
  .option("--build-output <dir>", "Directory of built blog pages")
  .option(
    "--public-key <path>",
    "Published public key armor to verify the signature against"
  )
  .option(
    "--expected-sha256 <hex>",
    "Require the SHA-256 of the previously reviewed unsigned manifest before card access"
  )
  .option("--dry-run", "Print the unsigned manifest without signing")
  .action(
    async (
      options: SigningOptions & {
        manifest?: string
        buildOutput?: string
        publicKey?: string
        expectedSha256?: string
        dryRun?: boolean
      }
    ) => {
      try {
        const candidate =
          options.candidateRoot === undefined
            ? undefined
            : realpathSync(options.candidateRoot)
        const output = await signManifest({
          candidateRoot: candidate,
          candidatePolicy: options.candidatePolicy,
          candidateSha256: options.candidateSha256,
          signingSubkey: options.signingSubkey,
          manifestPath: options.manifest ?? defaultManifestPath(candidate),
          buildOutputDir:
            options.buildOutput ?? defaultBuildOutputDir(candidate),
          publicKeyPath: options.publicKey ?? defaultPublicKeyPath(candidate),
          ...(options.expectedSha256 === undefined
            ? {}
            : { expectedSha256: options.expectedSha256 }),
          dryRun: options.dryRun === true,
          logger: log,
        })
        process.stdout.write(output.endsWith("\n") ? output : `${output}\n`)
      } catch (error) {
        log.error(error instanceof Error ? error.message : String(error))
        process.exit(1)
      }
    }
  )

selectedCommand("verify")
  .description(
    "Recompute built article hashes and compare them against the manifest and the published .txt files"
  )
  .option("--manifest <path>", "Manifest path to verify")
  .option("--build-output <dir>", "Directory of built blog pages")
  .option(
    "--article-text-dir <dir>",
    "Directory of each post's published normalised article text, as <slug>.txt"
  )
  .option("--public-key <path>", "PGP public key armor to verify against")
  .option(
    "--enforce",
    "Exit non-zero on drift instead of only reporting it",
    manifestEnforcementEnabled
  )
  .option(
    "--no-enforce",
    "Report drift without failing the run, overriding manifestEnforcementEnabled"
  )
  .action(
    async (
      options: SigningOptions & {
        manifest?: string
        buildOutput?: string
        articleTextDir?: string
        publicKey?: string
        enforce: boolean
      }
    ) => {
      let result
      try {
        const context = hasSelection(options)
          ? await loadSigningContext(process.cwd(), options)
          : undefined
        const candidate =
          options.candidateRoot === undefined ? undefined : context?.root
        const publicKeyArmor = readFileSync(
          options.publicKey ?? defaultPublicKeyPath(candidate),
          "utf8"
        )
        if (
          context?.certificate !== undefined &&
          context.certificate !== publicKeyArmor
        ) {
          throw new Error(
            "Manifest verification certificate differs from the exact policy certificate"
          )
        }
        result = await runManifestGate({
          manifestPath: options.manifest ?? defaultManifestPath(candidate),
          publicKeyArmor,
          expectedFingerprint: context?.primary ?? canary.fingerprint,
          buildOutputDir:
            options.buildOutput ?? defaultBuildOutputDir(candidate),
          articleTextDir:
            options.articleTextDir ?? defaultArticleTextDir(candidate),
          enforced: options.enforce,
        })
      } catch (error) {
        log.error(error instanceof Error ? error.message : String(error))
        process.exit(64)
      }

      if (result.messages.length === 0) {
        log.success("Every published post matches the signed manifest.")
      }

      for (const message of result.messages) {
        if (result.enforced) {
          log.error(message)
        } else {
          log.warn(message)
        }
      }

      if (!result.enforced && result.messages.length > 0) {
        log.info(
          "Not enforced: this run reports drift without failing. Pass --enforce to fail on it."
        )
      }

      process.exit(manifestProcessExitCode(result.exitCode))
    }
  )

await program.parseAsync(process.argv)
