import { mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs"

import { join } from "node:path"

import { Command } from "commander"

import {
  exitWithError,
  printResult,
  stderrLogger,
  withSigningOptions,
} from "@/cli/shared/signing"
import { canary } from "@/lib/canary/canary"
import { manifestEnforcementEnabled } from "@/lib/manifest/manifest-policy"
import { signArticleProof } from "@/lib/manifest/article-proof-sign"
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
  hasSigningSelection,
  loadSigningContext,
  type SigningOptions,
} from "@/lib/renew/signing-profile"
import { withSigningLock } from "@/lib/signing-lock"

const log = stderrLogger("manifest")

const program = new Command()
  .name("manifest")
  .description(
    "Generate and verify the clearsigned manifest attesting to built post content"
  )

const selectedCommand = (name: string) =>
  withSigningOptions(program.command(name))

selectedCommand("generate")
  .description(
    "Hash every published post's built article text, write the unsigned manifest, and publish each post's normalized text"
  )
  .option("--manifest <path>", "Manifest output path")
  .option("--build-output <dir>", "Directory of built blog pages")
  .option(
    "--article-text-dir <dir>",
    "Directory to publish each post's normalized article text to, as <slug>.txt"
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
        const context = hasSigningSelection(options)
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
        await withSigningLock(context?.root ?? process.cwd(), () => {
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
        log.info(
          "Sign it with `bun run manifest sign`, which regenerates, clearsigns and overwrites it."
        )
      } catch (error) {
        exitWithError(log, error)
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
        printResult(output)
      } catch (error) {
        exitWithError(log, error)
      }
    }
  )

selectedCommand("sign-article")
  .argument("<slug>", "Hidden article slug")
  .description("Clearsign a hidden article's URL and normalized text digest")
  .option("--build-output <dir>", "Directory of built blog pages")
  .option("--expected-sha256 <hex>", "SHA-256 of the reviewed unsigned proof")
  .option("--dry-run", "Print the unsigned article proof without signing")
  .action(
    async (
      slug: string,
      options: SigningOptions & {
        buildOutput?: string
        expectedSha256?: string
        dryRun?: boolean
      }
    ) => {
      try {
        printResult(
          await signArticleProof({
            ...options,
            slug,
            buildOutputDir:
              options.buildOutput ??
              defaultBuildOutputDir(options.candidateRoot),
            dryRun: options.dryRun === true,
            logger: log,
          })
        )
      } catch (error) {
        exitWithError(log, error)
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
    "Directory of each post's published normalized article text, as <slug>.txt"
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
        const context = hasSigningSelection(options)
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
        exitWithError(log, error, 64)
      }

      if (result.messages.length === 0) {
        log.success(
          "Every article matches its signed manifest entry or individual proof."
        )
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
