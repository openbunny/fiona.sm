import { readFileSync } from "node:fs"
import { mkdir, mkdtemp, rm } from "node:fs/promises"
import { dirname, join, resolve } from "node:path"

import { Command, Option } from "commander"
import { consola } from "consola"

import { anchorDir, checkoutRoot, loadAnchor, loadRoot } from "@/lib/pqc/anchor"
import {
  type KeyPaths,
  checkedPin,
  finalizeStaging,
  freezeInputs,
  freezePin,
  planActivation,
  requireClassicallySigned,
  resignCommands,
  signingCommands,
  verifyStaging,
  writeStaging,
} from "@/lib/pqc/ceremony"
import { sopChecker } from "@/lib/pqc/checker"
import { type Evaluation, type Finding, evaluate } from "@/lib/pqc/evaluate"
import { runGate } from "@/lib/pqc/gate"
import { algorithmNames, parsePolicy, sha256Hex } from "@/lib/pqc/policy"
import { localSite, remoteSite } from "@/lib/pqc/site"
import { lockState } from "@/lib/pqc/state"
import {
  signaturePolicy,
  writeEmailSignatures,
} from "@/lib/publish/email-signature"

const log = consola
  .create({ stdout: process.stderr, stderr: process.stderr })
  .withTag("pqc")
const exitFailed = 1
const exitUsage = 2

function printFindings(findings: readonly Finding[]) {
  for (const finding of findings) {
    const line = `${finding.code} ${finding.subject}: ${finding.detail}`
    if (finding.severity === "error") log.error(line)
    else log.info(line)
  }
}

const resignHint = new Set(["MISSING_SIGNATURE", "INVALID_SIGNATURE"])

function hintResign(findings: readonly Finding[]) {
  if (
    findings.some(
      (finding) =>
        resignHint.has(finding.code) &&
        finding.subject.startsWith("/crypto/signatures/")
    )
  ) {
    log.info(
      "an artifact changed after it was signed: print its signing commands with `bun run pqc resign` (docs/security/PQC_CEREMONY.md)"
    )
  }
}

async function keyExpiryWarnings(site: string, now: Date) {
  const { policy } = loadAnchor()
  const reader = localSite(site)
  const checker = sopChecker()
  for (const identity of policy.identities) {
    if (identity.certificateSha256 === null) continue
    const bytes = await reader.read(identity.certificate)
    if (!bytes) {
      log.warn(`${identity.role}: ${identity.certificate} is missing`)
      continue
    }
    const facts = await checker.inspectCertificate(identity.role, bytes)
    const expires = facts.keys.find(
      (key) => key.fingerprint === facts.fingerprint
    )?.expires
    if (!expires) continue
    const days = Math.floor((Date.parse(expires) - now.getTime()) / 86_400_000)
    if (days < 60) {
      log.warn(
        `the ${identity.role} key expires ${expires} (${days} days); plan a rotation epoch (PQC_CEREMONY.md, renewing)`
      )
    }
  }
}

function keyPaths(options: {
  compositeKey?: string
  hashKey?: string
  outgoingCompositeKey?: string
  outgoingHashKey?: string
}): KeyPaths {
  return {
    incoming: {
      composite: options.compositeKey,
      "hash-based": options.hashKey,
    },
    outgoing: {
      composite: options.outgoingCompositeKey,
      "hash-based": options.outgoingHashKey,
    },
  }
}

function report(evaluation: Evaluation, json: boolean) {
  if (json) {
    process.stdout.write(`${JSON.stringify(evaluation, null, 2)}\n`)
    return
  }
  printFindings(evaluation.findings)
  const summary = `policy epoch ${evaluation.epoch} (${evaluation.phase}), ${evaluation.status}${evaluation.witnessed ? "" : ", unwitnessed"}`
  if (evaluation.status === "failed") log.error(summary)
  else log.success(summary)
}

async function guarded(action: () => Promise<number>) {
  try {
    process.exitCode = await action()
  } catch (error) {
    log.error(error instanceof Error ? error.message : String(error))
    process.exitCode = exitUsage
  }
}

const program = new Command()
  .name("pqc")
  .description(
    "Verify and prepare the post-quantum OpenPGP trust policy (RFC 9980); never signs"
  )

program
  .command("status")
  .description("Show the pinned trust anchor and whether it is activated")
  .option("--json", "Machine-readable output")
  .option("--site <dir>", "Directory holding the pinned certificates", "public")
  .action((options: { json?: boolean; site: string }) =>
    guarded(async () => {
      const anchor = loadAnchor()
      const { policy } = anchor
      const summary = {
        epoch: policy.epoch,
        phase: policy.phase,
        activated: policy.phase !== "legacy",
        policySha256: anchor.sha256,
        expires: policy.expires,
        identities: policy.identities.map((identity) => ({
          role: identity.role,
          fingerprint: identity.fingerprint,
          algorithm: algorithmNames[identity.algorithm] ?? identity.algorithm,
        })),
      }
      if (options.json)
        process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`)
      else {
        log.info(
          `pinned policy epoch ${summary.epoch}, phase ${summary.phase}, sha256 ${summary.policySha256}`
        )
        for (const identity of summary.identities) {
          log.info(
            `${identity.role}: ${identity.fingerprint} (${identity.algorithm})`
          )
        }
        const daysLeft = Math.floor(
          (Date.parse(summary.expires) - Date.now()) / 86_400_000
        )
        if (daysLeft < 60) {
          log.warn(
            `the pinned policy expires ${summary.expires} (${daysLeft} days); plan the next epoch (PQC_CEREMONY.md, renewing)`
          )
        }
        if (summary.activated) {
          try {
            await keyExpiryWarnings(options.site, new Date())
          } catch (error) {
            log.warn(`key expiry not checked: ${String(error)}`)
          }
          log.success("post-quantum policy activated")
        } else
          log.warn(
            "post-quantum policy NOT ACTIVATED; classical signatures only"
          )
      }
      return 0
    })
  )

program
  .command("gate")
  .description(
    "Build gate: no /crypto/ before activation, full verification after it"
  )
  .option("--site <dir>", "Exported or public site directory", "out")
  .action((options: { site: string }) =>
    guarded(async () => {
      const result = await runGate(
        options.site,
        loadAnchor(),
        sopChecker(),
        new Date(),
        loadRoot()
      )
      printFindings(result.findings)
      if (!result.ok) {
        hintResign(result.findings)
        log.error(`pqc gate failed (epoch ${result.epoch}, ${result.phase})`)
        return exitFailed
      }
      log.success(
        result.phase === "legacy"
          ? "pqc gate: not activated, no post-quantum artifacts published"
          : `pqc gate: epoch ${result.epoch} (${result.phase}) authenticated`
      )
      return 0
    })
  )

program
  .command("verify")
  .description("Verify a site against a trust anchor and remembered state")
  .addOption(
    new Option("--site <dir>", "Local site directory").conflicts("remote")
  )
  .option(
    "--remote <origin>",
    "Fetch from an https origin (bounded, read-only)"
  )
  .option(
    "--trust-anchor <policy>",
    "Pinned policy file to start from (default: lib/pqc/anchor)"
  )
  .option(
    "--state <file>",
    "Remembered state for rollback detection; updated on success"
  )
  .option(
    "--trust-anchor-sha256 <hex>",
    "SHA-256 of --trust-anchor recorded out of band; the run fails on a mismatch"
  )
  .option("--json", "Machine-readable output")
  .action(
    (options: {
      site?: string
      remote?: string
      trustAnchor?: string
      trustAnchorSha256?: string
      state?: string
      json?: boolean
    }) =>
      guarded(async () => {
        if (!options.site && !options.remote) {
          throw new Error("pass --site <dir> or --remote <origin>")
        }
        if (options.trustAnchorSha256 !== undefined) {
          if (!/^[0-9a-f]{64}$/iu.test(options.trustAnchorSha256)) {
            throw new Error(
              `--trust-anchor-sha256 must be 64 hexadecimal digits, not ${JSON.stringify(options.trustAnchorSha256)}`
            )
          }
          if (!options.trustAnchor) {
            throw new Error("--trust-anchor-sha256 needs --trust-anchor")
          }
        }
        const anchor = options.trustAnchor
          ? parsePolicy(readFileSync(options.trustAnchor))
          : loadAnchor()
        if (
          options.trustAnchorSha256 !== undefined &&
          anchor.sha256 !== options.trustAnchorSha256.toLowerCase()
        ) {
          throw new Error(
            `--trust-anchor hashes to ${anchor.sha256}, not the recorded ${options.trustAnchorSha256}`
          )
        }
        if (!options.trustAnchor && !options.json) {
          log.warn(
            "using the repository's pinned anchor; pass --trust-anchor with independently obtained bytes for an independent check"
          )
        }
        const lock = options.state ? await lockState(options.state) : undefined
        try {
          const evaluation = await evaluate({
            anchor,
            reader: options.remote
              ? remoteSite(options.remote)
              : localSite(options.site ?? "out"),
            checker: sopChecker(),
            now: new Date(),
            state: lock?.state,
          })
          if (lock && evaluation.nextState) {
            await lock.commit(evaluation.nextState)
          }
          report(evaluation, Boolean(options.json))
          return evaluation.status === "failed" ? exitFailed : 0
        } finally {
          await lock?.release()
        }
      })
  )

program
  .command("inspect-policy <file>")
  .description("Parse a policy file strictly and print it with its SHA-256")
  .action((file: string) =>
    guarded(async () => {
      const parsed = parsePolicy(readFileSync(file))
      process.stdout.write(
        `${JSON.stringify({ sha256: parsed.sha256, policy: parsed.policy }, null, 2)}\n`
      )
      return 0
    })
  )

program
  .command("resign")
  .description(
    "Print the commands that re-sign changed artifacts under the pinned policy; never signs"
  )
  .option("--site <dir>", "Directory holding the signed artifacts", "public")
  .option("--artifact <path>", "Only this artifact, for example /canary.asc")
  .option("--composite-key <file>", "Secret key path to print in commands")
  .option("--hash-key <file>", "Secret key path to print in commands")
  .action(
    (options: {
      site: string
      artifact?: string
      compositeKey?: string
      hashKey?: string
    }) =>
      guarded(async () => {
        const pinned = loadAnchor()
        const { policy } = pinned
        if (policy.phase === "legacy") {
          throw new Error(
            "the pinned policy is not activated; nothing to re-sign"
          )
        }
        const paths = policy.artifacts
          .filter((artifact) => Object.keys(artifact.signatures).length > 0)
          .map((artifact) => artifact.path)
          .filter((path) => !options.artifact || path === options.artifact)
        if (paths.length === 0) throw new Error("no artifact matches")
        const reader = localSite(options.site)
        const classical = policy.identities.find(
          (identity) => identity.role === "classical"
        )
        const certificate =
          classical && (await reader.read(classical.certificate))
        if (!classical || !certificate)
          throw new Error("the pinned classical certificate is missing")
        if (sha256Hex(certificate) !== classical.certificateSha256) {
          throw new Error(
            `${classical.certificate} does not match the sha-256 the pinned policy names`
          )
        }
        const checker = sopChecker()
        const facts = await checker.inspectCertificate("classical", certificate)
        if (facts.fingerprint !== classical.fingerprint) {
          throw new Error(
            `${classical.certificate} is ${facts.fingerprint}, the pinned policy names ${classical.fingerprint}`
          )
        }
        const verified = await requireClassicallySigned(
          paths,
          reader,
          certificate,
          checker
        )
        const pin = await checkedPin(anchorDir, pinned)
        const work = await mkdtemp(
          join(dirname(resolve(options.site)), ".pqc-resign-")
        )
        let commands: string[]
        try {
          commands = resignCommands(
            policy,
            options.site,
            keyPaths(options),
            work,
            await freezeInputs(work, verified),
            options.artifact,
            { lockRoot: checkoutRoot, pin: await freezePin(work, pin) }
          )
        } catch (error) {
          await rm(work, { recursive: true, force: true })
          throw error
        }
        if (commands.length === 0) {
          await rm(work, { recursive: true, force: true })
        }
        for (const command of commands) process.stdout.write(`${command}\n`)
        return 0
      })
  )

const ceremony = program
  .command("ceremony")
  .description(
    "Owner-operated activation; prints signing commands, never signs"
  )

ceremony
  .command("plan")
  .description("Stage the next policy epoch and print the signing commands")
  .requiredOption("--staging <dir>", "New, empty staging directory")
  .requiredOption("--composite-cert <file>", "ML-DSA+EdDSA public certificate")
  .requiredOption("--hash-cert <file>", "SLH-DSA public certificate")
  .option("--composite-key <file>", "Secret key path to print in commands")
  .option("--hash-key <file>", "Secret key path to print in commands")
  .option(
    "--outgoing-composite-key <file>",
    "In a rotation, the replaced composite key that signs the policy"
  )
  .option(
    "--outgoing-hash-key <file>",
    "In a rotation, the replaced hash-based key that signs the policy"
  )
  .addOption(
    new Option(
      "--phase <phase>",
      "Policy phase (default: the pinned phase, or dual when it is legacy)"
    ).choices(["dual", "pq"])
  )
  .requiredOption("--issued <instant>", "Policy start, YYYY-MM-DDTHH:MM:SSZ")
  .requiredOption("--expires <instant>", "Policy end, at most 400 days later")
  .option("--site <dir>", "Directory holding the signed artifacts", "public")
  .action(
    (options: {
      staging: string
      compositeCert: string
      hashCert: string
      compositeKey?: string
      hashKey?: string
      outgoingCompositeKey?: string
      outgoingHashKey?: string
      phase?: "dual" | "pq"
      issued: string
      expires: string
      site: string
    }) =>
      guarded(async () => {
        const anchor = loadAnchor()
        const classicalCertificate = readFileSync(
          join(options.site, "fiona.asc")
        )
        const plan = await planActivation({
          anchor,
          classicalCertificate,
          identities: [
            {
              role: "composite",
              certificate: readFileSync(options.compositeCert),
            },
            { role: "hash-based", certificate: readFileSync(options.hashCert) },
          ],
          phase:
            options.phase ??
            (anchor.policy.phase === "legacy" ? "dual" : anchor.policy.phase),
          issued: options.issued,
          expires: options.expires,
          checker: sopChecker(),
        })
        const verified = await requireClassicallySigned(
          plan.steps
            .map((step) => step.input)
            .filter((path) => !path.startsWith("/crypto/")),
          localSite(options.site),
          classicalCertificate,
          sopChecker()
        )
        const pin = await checkedPin(anchorDir, anchor)
        const work = `${resolve(options.staging)}.work`
        try {
          await mkdir(options.staging, { mode: 0o700 })
          await mkdir(work, { mode: 0o700 })
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error
          throw new Error(
            `${options.staging} or ${work} already exists. If nothing was signed from that plan, delete both and plan again; never plan again into a staging directory that already holds signatures; use a new staging directory instead.`,
            { cause: error }
          )
        }
        let commands: string[]
        try {
          await writeStaging(options.staging, plan)
          commands = signingCommands(
            plan,
            options.staging,
            options.site,
            keyPaths(options),
            work,
            await freezeInputs(work, verified),
            anchor.policy,
            { lockRoot: checkoutRoot, pin: await freezePin(work, pin) }
          )
        } catch (error) {
          await rm(options.staging, { recursive: true, force: true })
          await rm(work, { recursive: true, force: true })
          throw error
        }
        log.info(
          `staged policy epoch ${plan.policy.policy.epoch}, sha256 ${plan.policy.sha256}`
        )
        log.warn(
          "record this sha256 off this machine; the production check in PQC_CEREMONY.md needs it"
        )
        log.info(
          "run each command yourself, then `bun run pqc ceremony verify`:"
        )
        for (const command of commands) {
          process.stdout.write(`${command}\n`)
        }
        return 0
      })
  )

ceremony
  .command("verify")
  .description("Verify staged signatures as if they were published")
  .requiredOption("--staging <dir>", "Staging directory from `ceremony plan`")
  .option("--site <dir>", "Directory holding the signed artifacts", "public")
  .option("--json", "Machine-readable output")
  .action((options: { staging: string; site: string; json?: boolean }) =>
    guarded(async () => {
      const anchor = loadAnchor()
      const evaluation = await verifyStaging(
        options.staging,
        options.site,
        anchor,
        sopChecker(),
        new Date()
      )
      report(evaluation, Boolean(options.json))
      if (evaluation.status === "failed") return exitFailed
      if (evaluation.epoch !== anchor.policy.epoch + 1) {
        log.error(
          `staging must advance the pinned epoch ${anchor.policy.epoch} by one; it reached ${evaluation.epoch}`
        )
        return exitFailed
      }
      return evaluation.status === "authenticated" ? 0 : exitFailed
    })
  )

ceremony
  .command("finalize")
  .description(
    "Re-verify, then promote /crypto/ into the site and advance lib/pqc/anchor"
  )
  .requiredOption("--staging <dir>", "Verified staging directory")
  .option("--site <dir>", "Directory to promote into", "public")
  .action((options: { staging: string; site: string }) =>
    guarded(async () => {
      const result = await finalizeStaging({
        staging: options.staging,
        site: options.site,
        anchorDir,
        lockRoot: checkoutRoot,
        checker: sopChecker(),
        now: new Date(),
        onPinned: async (pinned) => {
          const { canary } = await import("@/lib/canary/canary")
          await writeEmailSignatures(checkoutRoot, {
            fingerprint: canary.fingerprint,
            siteOrigin: canary.siteOrigin,
            policy: signaturePolicy(pinned),
          })
        },
      })
      log.success(
        result.kind === "promoted"
          ? `promoted ${result.files.length} files; lib/pqc/anchor now pins epoch ${result.epoch}, and the site verifies from epoch 0 to it`
          : `already finalized: lib/pqc/anchor pins epoch ${result.epoch}, and the site verifies from epoch 0 to it`
      )
      return 0
    })
  )

await program.parseAsync()
