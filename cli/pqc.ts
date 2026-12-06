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
import {
  assertOwnedPublicSite,
  assertPrivateStaging,
} from "@/lib/pqc/ceremony-paths"
import { planClassicalRotation } from "@/lib/pqc/classical-rotation"
import { sopChecker } from "@/lib/pqc/checker"
import { type Evaluation, type Finding, evaluate } from "@/lib/pqc/evaluate"
import { runGate } from "@/lib/pqc/gate"
import {
  algorithmNames,
  maxPolicyBytes,
  parsePolicy,
  sha256Hex,
} from "@/lib/pqc/policy"
import { localSite, readRegularFile, remoteSite } from "@/lib/pqc/site"
import { lockState, replaceState } from "@/lib/pqc/state"
import { writeEmailSignatures } from "@/lib/publish/email-signature"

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
  classicalSigningSubkey?: string
  outgoingClassicalSigningSubkey?: string
  compositeKey?: string
  hashKey?: string
  outgoingCompositeKey?: string
  outgoingHashKey?: string
}): KeyPaths {
  return {
    incoming: {
      ...(options.classicalSigningSubkey
        ? { classical: options.classicalSigningSubkey }
        : {}),
      composite: options.compositeKey,
      "hash-based": options.hashKey,
    },
    outgoing: {
      ...(options.outgoingClassicalSigningSubkey
        ? { classical: options.outgoingClassicalSigningSubkey }
        : {}),
      composite: options.outgoingCompositeKey,
      "hash-based": options.outgoingHashKey,
    },
  }
}

function report(
  evaluation: Evaluation,
  json: boolean,
  details?: Record<string, unknown>
) {
  if (json) {
    process.stdout.write(
      `${JSON.stringify({ ...evaluation, ...details }, null, 2)}\n`
    )
    return
  }
  printFindings(evaluation.findings)
  const summary = `policy epoch ${evaluation.epoch} (${evaluation.phase}), ${evaluation.status}, local history: ${evaluation.localHistory}`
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

async function readAnchorFile(path: string) {
  const bytes = await readRegularFile(path, maxPolicyBytes)
  if (!bytes) throw new Error(`anchor file missing: ${path}`)
  return parsePolicy(bytes)
}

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
  .option(
    "--require-current",
    "Fail unless all required statements are authenticated and current on the local clock"
  )
  .option(
    "--require-existing-state",
    "Require a previous observation in --state"
  )
  .option(
    "--migrate-state",
    "Bind version 1 history to the verified policy origin and retain the original file"
  )
  .option("--json", "Machine-readable output")
  .action(
    (options: {
      site?: string
      remote?: string
      trustAnchor?: string
      requireCurrent?: boolean
      requireExistingState?: boolean
      migrateState?: boolean
      trustAnchorSha256?: string
      state?: string
      json?: boolean
    }) =>
      guarded(async () => {
        let stage = "arguments"
        const anchorSource = options.trustAnchor
          ? "supplied-file"
          : "repository-pin"
        const expectedDigest = options.trustAnchorSha256?.toLowerCase() ?? null
        let actualDigest: string | null = null
        const anchorEvidence = () => ({
          source: anchorSource,
          expectedDigest,
          actualDigest,
          matchesExpected:
            expectedDigest === null || actualDigest === null
              ? null
              : expectedDigest === actualDigest,
          independentAcquisition: "unverified",
        })
        try {
          if (
            (options.requireExistingState || options.migrateState) &&
            !options.state
          ) {
            throw new Error("state options require --state")
          }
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
          stage = "anchor"
          const anchor = options.trustAnchor
            ? await readAnchorFile(options.trustAnchor)
            : loadAnchor()
          actualDigest = anchor.sha256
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
              "using the repository's pinned anchor, which comes from the same origin as the policy; for an independent check pass --trust-anchor and --trust-anchor-sha256 with a digest authenticated over a channel you already trust"
            )
          }
          stage = "state-read"
          const lock = options.state
            ? await lockState(options.state)
            : undefined
          let result: Evaluation
          let details: Record<string, unknown>
          let admitted: boolean
          try {
            if (options.migrateState && lock?.state?.version !== 1)
              throw new Error("migration requires an existing version 1 state")
            if (options.requireExistingState && !lock?.state) {
              throw new Error("previous monitoring state is missing")
            }
            if (lock?.state?.version === 1 && !options.migrateState) {
              throw new Error(
                "version 1 state needs an explicit --migrate-state to bind its verified lineage to this origin"
              )
            }
            stage = "verification"
            const now = new Date()
            const evaluation = await evaluate({
              anchor,
              reader: options.remote
                ? remoteSite(options.remote)
                : localSite(options.site ?? "out"),
              checker: sopChecker(),
              now,
              state: lock?.state,
            })
            const ended = evaluation.findings
              .filter((finding) => finding.code === "STATEMENT_ENDED")
              .map((finding) => finding.subject)
            const freshness =
              evaluation.status !== "authenticated"
                ? "undetermined"
                : ended.length
                  ? "ended"
                  : "current"
            admitted =
              evaluation.status !== "failed" &&
              (!options.requireCurrent || freshness === "current")
            let persistence = lock ? "skipped" : "disabled"
            if (lock && admitted && evaluation.nextState) {
              stage = "state-write"
              await lock.commit(evaluation.nextState)
              persistence = "saved"
            }
            result = evaluation
            details = {
              anchor: anchorEvidence(),
              mode: options.requireCurrent ? "require-current" : "verify",
              admitted,
              freshness,
              ended,
              clock: { source: "local", observedAt: now.toISOString() },
              persistence,
            }
          } finally {
            try {
              await lock?.release()
            } catch (error) {
              stage = "state-release"
              throw error
            }
          }
          report(result, Boolean(options.json), details)
          if (!admitted && options.requireCurrent && !options.json)
            log.error("current authentication required")
          return admitted ? 0 : exitFailed
        } catch (error) {
          if (!options.json) throw error
          process.stdout.write(
            JSON.stringify({
              status: "failed",
              admitted: false,
              stage,
              anchor: anchorEvidence(),
              reason: error instanceof Error ? error.message : String(error),
              persistence:
                stage === "state-write" || stage === "state-release"
                  ? "uncertain"
                  : "skipped",
            }) + "\n"
          )
          return exitUsage
        }
      })
  )

const state = program
  .command("state")
  .description("Manage local monitoring evidence")
state
  .command("reset <path>")
  .description("Archive local history and start a new observation sequence")
  .action((path: string) =>
    guarded(async () => {
      const archive = await replaceState(path)
      log.info(
        `prior history retained at ${archive}; the next observation initializes new history`
      )
      return 0
    })
  )
state
  .command("import <source> <path>")
  .description(
    "Import trusted origin-bound local evidence and archive the previous state"
  )
  .action((source: string, path: string) =>
    guarded(async () => {
      const archive = await replaceState(path, source)
      log.info(
        archive
          ? `imported local history; previous state retained at ${archive}`
          : "imported local history"
      )
      return 0
    })
  )

program
  .command("inspect-policy <file>")
  .description("Parse a policy file strictly and print it with its SHA-256")
  .action((file: string) =>
    guarded(async () => {
      const parsed = await readAnchorFile(file)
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
        assertOwnedPublicSite(checkoutRoot, options.site)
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
          checker,
          ...(classical.classicalProfile
            ? ([classical.classicalProfile] as const)
            : [])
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
  .command("prepare-policy")
  .description(
    "Write the canonical classical-rotation proposal before the owner signs any artifact"
  )
  .requiredOption("--classical-cert <file>", "Incoming public certificate")
  .addOption(
    new Option(
      "--classical-profile <curve>",
      "Required curve for the certification primary and every signer"
    )
      .choices(["nist-p521", "nist-p384"])
      .makeOptionMandatory()
  )
  .requiredOption(
    "--signing-subkey <fingerprint>",
    "Full fingerprint of the daily signing subkey"
  )
  .option(
    "--spare-signing-subkey <fingerprint>",
    "Full fingerprint of a pre-authorized spare"
  )
  .requiredOption("--issued <instant>", "Policy start")
  .requiredOption("--expires <instant>", "Policy end")
  .option("--site <dir>", "Existing signed site", "public")
  .action(
    (options: {
      classicalCert: string
      classicalProfile: "nist-p521" | "nist-p384"
      signingSubkey: string
      spareSigningSubkey?: string
      issued: string
      expires: string
      site: string
    }) =>
      guarded(async () => {
        const plan = await planClassicalRotation({
          anchor: loadAnchor(),
          reader: localSite(options.site),
          checker: sopChecker(),
          classicalCertificate: readFileSync(options.classicalCert),
          curve: options.classicalProfile,
          signingKeys: [
            options.signingSubkey,
            ...(options.spareSigningSubkey ? [options.spareSigningSubkey] : []),
          ],
          issued: options.issued,
          expires: options.expires,
        })
        process.stdout.write(plan.policy.bytes)
        return 0
      })
  )

ceremony
  .command("plan")
  .description("Stage the next policy epoch and print the signing commands")
  .requiredOption("--staging <dir>", "New, empty staging directory")
  .option(
    "--candidate-policy <file>",
    "Reviewed canonical proposal from prepare-policy"
  )
  .option(
    "--candidate-site <dir>",
    "Private directory containing the new wrappers and fiona.asc"
  )
  .option(
    "--classical-signing-subkey <fingerprint>",
    "Select an authorized incoming or retained signing subkey"
  )
  .option(
    "--outgoing-classical-signing-subkey <fingerprint>",
    "Select an outgoing authorized signing subkey"
  )
  .option("--composite-cert <file>", "ML-DSA+EdDSA public certificate")
  .option("--hash-cert <file>", "SLH-DSA public certificate")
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
  .option("--issued <instant>", "Policy start, YYYY-MM-DDTHH:MM:SSZ")
  .option("--expires <instant>", "Policy end, at most 400 days later")
  .option("--site <dir>", "Directory holding the signed artifacts", "public")
  .action(
    (options: {
      staging: string
      compositeCert?: string
      hashCert?: string
      candidatePolicy?: string
      candidateSite?: string
      classicalSigningSubkey?: string
      outgoingClassicalSigningSubkey?: string
      compositeKey?: string
      hashKey?: string
      outgoingCompositeKey?: string
      outgoingHashKey?: string
      phase?: "dual" | "pq"
      issued?: string
      expires?: string
      site: string
    }) =>
      guarded(async () => {
        assertPrivateStaging(checkoutRoot, options.staging)
        const anchor = loadAnchor()
        const checker = sopChecker()
        const reader = localSite(options.site)
        const candidate =
          options.candidateSite && localSite(options.candidateSite)
        const classicalCertificate = readFileSync(
          join(options.candidateSite ?? options.site, "fiona.asc")
        )
        const prepare = async () => {
          if (options.candidatePolicy || options.candidateSite) {
            if (!options.candidatePolicy || !candidate)
              throw new Error(
                "classical rotation requires both --candidate-policy and --candidate-site"
              )
            if (
              options.compositeCert ||
              options.hashCert ||
              options.issued ||
              options.expires ||
              options.phase
            ) {
              throw new Error(
                "the reviewed candidate policy supplies the certificates, phase and dates"
              )
            }
            const proposed = parsePolicy(readFileSync(options.candidatePolicy))
            const profile = proposed.policy.identities.find(
              (identity) => identity.role === "classical"
            )?.classicalProfile
            if (!profile)
              throw new Error("candidate policy has no classical profile")
            const plan = await planClassicalRotation({
              anchor,
              reader,
              checker,
              classicalCertificate,
              candidate,
              curve: profile.curve,
              signingKeys: profile.signingKeys,
              issued: proposed.policy.issued,
              expires: proposed.policy.expires,
            })
            if (plan.policy.sha256 !== proposed.sha256)
              throw new Error(
                "the candidate certificate, predecessor or policy fields changed since prepare-policy"
              )
            return plan
          }
          if (
            !options.compositeCert ||
            !options.hashCert ||
            !options.issued ||
            !options.expires
          ) {
            throw new Error(
              "supply the certificates and dates, or a reviewed classical rotation proposal"
            )
          }
          return planActivation({
            anchor,
            classicalCertificate,
            reader,
            identities: [
              {
                role: "composite",
                certificate: readFileSync(options.compositeCert),
              },
              {
                role: "hash-based",
                certificate: readFileSync(options.hashCert),
              },
            ],
            phase:
              options.phase ??
              (anchor.policy.phase === "legacy" ? "dual" : anchor.policy.phase),
            issued: options.issued,
            expires: options.expires,
            checker,
          })
        }
        const plan = await prepare()
        const verified = candidate
          ? new Map(
              [...plan.files].filter(([path]) => !path.startsWith("/crypto/"))
            )
          : await requireClassicallySigned(
              anchor.policy.artifacts.map((artifact) => artifact.path),
              reader,
              classicalCertificate,
              checker,
              anchor.policy.identities.find(
                (identity) => identity.role === "classical"
              )?.classicalProfile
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
            await freezeInputs(work, verified, plan.policy),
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
      assertOwnedPublicSite(checkoutRoot, options.site)
      assertPrivateStaging(checkoutRoot, options.staging)
      const result = await finalizeStaging({
        staging: options.staging,
        site: options.site,
        anchorDir,
        lockRoot: checkoutRoot,
        checker: sopChecker(),
        now: new Date(),
        beforePin: (pinned) => writeEmailSignatures(checkoutRoot, pinned),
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
