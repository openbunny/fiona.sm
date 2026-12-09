import { errorMessage } from "@/lib/error-message"
import { loadAnchor } from "@/lib/pqc/anchor"
import { sopChecker } from "@/lib/pqc/checker"
import { type Evaluation, evaluate } from "@/lib/pqc/evaluate"
import { type ParsedPolicy, hex64 } from "@/lib/pqc/policy"
import { localSite, remoteSite } from "@/lib/pqc/site"
import { lockState } from "@/lib/pqc/state"

export type MonitorOptions = {
  readonly site?: string | undefined
  readonly remote?: string | undefined
  readonly trustAnchor?: string | undefined
  readonly trustAnchorSha256?: string | undefined
  readonly state?: string | undefined
  readonly requireCurrent?: boolean | undefined
  readonly requireExistingState?: boolean | undefined
  readonly migrateState?: boolean | undefined
}

type MonitorDeps = {
  readonly readPolicy: (path: string) => Promise<ParsedPolicy>
  readonly warn: (message: string) => void
}

type AnchorEvidence = {
  readonly source: "supplied-file" | "repository-pin"
  readonly expectedDigest: string | null
  readonly actualDigest: string | null
  readonly matchesExpected: boolean | null
  readonly independentAcquisition: "unverified"
}

type Stage =
  | "arguments"
  | "anchor"
  | "state-read"
  | "verification"
  | "state-write"
  | "state-release"

const uncertainPersistence: ReadonlySet<Stage> = new Set([
  "state-write",
  "state-release",
])

type Monitoring =
  | {
      readonly kind: "evaluated"
      readonly evaluation: Evaluation
      readonly details: {
        readonly anchor: AnchorEvidence
        readonly mode: "require-current" | "verify"
        readonly admitted: boolean
        readonly freshness: "current" | "ended" | "undetermined"
        readonly ended: readonly string[]
        readonly clock: {
          readonly source: "local"
          readonly observedAt: string
        }
        readonly persistence: "disabled" | "skipped" | "saved"
      }
    }
  | {
      readonly kind: "refused"
      readonly stage: Stage
      readonly anchor: AnchorEvidence
      readonly reason: string
      readonly persistence: "uncertain" | "skipped"
    }

export async function verifyAgainstAnchor(
  options: MonitorOptions,
  deps: MonitorDeps
): Promise<Monitoring> {
  let stage: Stage = "arguments"
  const expectedDigest = options.trustAnchorSha256?.toLowerCase() ?? null
  let actualDigest: string | null = null
  const anchorEvidence = (): AnchorEvidence => ({
    source: options.trustAnchor ? "supplied-file" : "repository-pin",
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
    )
      throw new Error("state options require --state")
    if (!options.site && !options.remote)
      throw new Error("pass --site <dir> or --remote <origin>")
    if (expectedDigest !== null) {
      if (!hex64.safeParse(expectedDigest).success) {
        throw new Error(
          `--trust-anchor-sha256 must be 64 hexadecimal digits, not ${JSON.stringify(options.trustAnchorSha256)}`
        )
      }
      if (!options.trustAnchor)
        throw new Error("--trust-anchor-sha256 needs --trust-anchor")
    }
    stage = "anchor"
    const anchor = options.trustAnchor
      ? await deps.readPolicy(options.trustAnchor)
      : loadAnchor()
    actualDigest = anchor.sha256
    if (expectedDigest !== null && anchor.sha256 !== expectedDigest) {
      throw new Error(
        `--trust-anchor hashes to ${anchor.sha256}, not the recorded ${options.trustAnchorSha256}`
      )
    }
    if (!options.trustAnchor) {
      deps.warn(
        "using the repository's pinned anchor, which comes from the same origin as the policy; for an independent check pass --trust-anchor and --trust-anchor-sha256 with a digest authenticated over a channel you already trust"
      )
    }
    stage = "state-read"
    const lock = options.state ? await lockState(options.state) : undefined
    try {
      if (options.migrateState && lock?.state?.version !== 1)
        throw new Error("migration requires an existing version 1 state")
      if (options.requireExistingState && !lock?.state)
        throw new Error("previous monitoring state is missing")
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
      const admitted =
        evaluation.status !== "failed" &&
        (!options.requireCurrent || freshness === "current")
      let persistence: "disabled" | "skipped" | "saved" = lock
        ? "skipped"
        : "disabled"
      if (lock && admitted && evaluation.nextState) {
        stage = "state-write"
        await lock.commit(evaluation.nextState)
        persistence = "saved"
      }
      return {
        kind: "evaluated",
        evaluation,
        details: {
          anchor: anchorEvidence(),
          mode: options.requireCurrent ? "require-current" : "verify",
          admitted,
          freshness,
          ended,
          clock: { source: "local", observedAt: now.toISOString() },
          persistence,
        },
      }
    } finally {
      try {
        await lock?.release()
      } catch (error) {
        stage = "state-release"
        throw error
      }
    }
  } catch (error) {
    return {
      kind: "refused",
      stage,
      anchor: anchorEvidence(),
      reason: errorMessage(error),
      persistence: uncertainPersistence.has(stage) ? "uncertain" : "skipped",
    }
  }
}
