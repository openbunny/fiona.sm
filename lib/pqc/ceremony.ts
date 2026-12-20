import {
  link,
  lstat,
  mkdir,
  readFile,
  readdir,
  rename,
  unlink,
  writeFile,
} from "node:fs/promises"
import { dirname, extname, join, relative, resolve } from "node:path"

import {
  type AnchorPin,
  loadAnchor,
  loadRoot,
  parsePin,
} from "@/lib/pqc/anchor"
import {
  classicalBindingDigestProblem,
  classicalProfileProblem,
  classicalSignatureAllowed,
  classicalSignatureHash,
  gpgClassicalDigest,
} from "@/lib/pqc/classical-profile"
import { type Evaluation, clockSkewMs, evaluate } from "@/lib/pqc/evaluate"
import { runGate } from "@/lib/pqc/gate"
import {
  type ClassicalProfile,
  type MailCertificate,
  type IdentityRole,
  artifactSignaturePath,
  certificatePath,
  identityRoles,
  type ParsedPolicy,
  type PolicyIdentity,
  type TrustPolicy,
  parsePolicy,
  policyPath,
  policySignaturePath,
  serializePolicy,
  sha256Hex,
  succeeds,
} from "@/lib/pqc/policy"
import { requiredPolicySigners, weakenings } from "@/lib/pqc/policy-transition"
import { localSite, overlay } from "@/lib/pqc/site"
import type {
  CertificateFacts,
  Checker,
  SiteReader,
} from "@/lib/pqc/verifier-types"
import { signingLockName, withSigningLock } from "@/lib/signing-lock"

type NewIdentity = {
  readonly role: Exclude<IdentityRole, "classical">
  readonly certificate: Uint8Array
}

export type PlanInput = {
  readonly anchor: ParsedPolicy
  readonly identities: readonly NewIdentity[]
  readonly classicalCertificate: Uint8Array
  readonly phase: "dual" | "pq"
  readonly issued: string
  readonly expires: string
  readonly checker: Checker
  readonly reader?: SiteReader
  readonly rotation?: {
    readonly profile: ClassicalProfile
    readonly correspondence: MailCertificate
    readonly candidateFiles?: ReadonlyMap<string, Uint8Array> | undefined
  }
  readonly now?: Date
  readonly allowTestOnly?: boolean
}

type SigningStep = {
  readonly signer: PolicyIdentity
  readonly input: string
  readonly output: string
}

export type Plan = {
  readonly policy: ParsedPolicy
  readonly files: ReadonlyMap<string, Uint8Array>
  readonly steps: readonly SigningStep[]
  readonly previousFiles: ReadonlyMap<string, Uint8Array>
}

function primaryKey(facts: CertificateFacts) {
  const primary = facts.keys.find(
    (key) => key.fingerprint === facts.fingerprint
  )
  if (!primary) throw new Error("certificate has no primary key")
  return primary
}

async function pinnedIdentity(
  role: IdentityRole,
  certificate: Uint8Array,
  input: PlanInput,
  files: Map<string, Uint8Array>,
  profile?: ClassicalProfile
): Promise<PolicyIdentity> {
  const facts = await input.checker.inspectCertificate(role, certificate)
  if (
    !input.allowTestOnly &&
    facts.userIds?.some((userId) => userId.includes("TEST-ONLY"))
  ) {
    throw new Error("refusing a TEST-ONLY certificate in a production policy")
  }
  const primary = primaryKey(facts)
  if (
    primary.expires &&
    Date.parse(input.expires) > Date.parse(primary.expires)
  ) {
    throw new Error(
      `the ${role} key ${facts.fingerprint} expires ${primary.expires}, before the policy's --expires ${input.expires}`
    )
  }
  if (role === "classical") {
    const problem = profile
      ? classicalProfileProblem(facts, profile, input.expires)
      : classicalBindingDigestProblem(facts)
    if (problem) throw new Error(problem)
  }
  const sha256 = sha256Hex(certificate)
  const path = certificatePath(facts.fingerprint, sha256)
  files.set(path, certificate)
  return {
    role,
    fingerprint: facts.fingerprint,
    algorithm: primary.algorithmId,
    ...(profile ? { classicalProfile: profile } : {}),
    certificate: path,
    certificateSha256: sha256,
  }
}

export async function planActivation(input: PlanInput): Promise<Plan> {
  const current = input.anchor.policy
  const now = (input.now ?? new Date()).getTime()
  if (Date.parse(input.issued) > now + clockSkewMs) {
    throw new Error(`--issued ${input.issued} is in the future`)
  }
  if (Date.parse(input.expires) <= now) {
    throw new Error(`--expires ${input.expires} has already passed`)
  }
  const files = new Map<string, Uint8Array>()
  const identities: PolicyIdentity[] = []
  const classical = current.identities.find((i) => i.role === "classical")
  if (!classical)
    throw new Error("the current policy has no classical identity")
  const frozen = await pinnedIdentity(
    "classical",
    input.classicalCertificate,
    input,
    files,
    input.rotation?.profile ?? classical.classicalProfile
  )
  if (!input.rotation && frozen.fingerprint !== classical.fingerprint) {
    throw new Error(
      `the classical certificate is ${frozen.fingerprint}, the policy names ${classical.fingerprint}`
    )
  }
  identities.push(frozen)
  for (const candidate of input.identities) {
    identities.push(
      await pinnedIdentity(candidate.role, candidate.certificate, input, files)
    )
  }
  identities.sort((a, b) => a.role.localeCompare(b.role))
  const signers: IdentityRole[] =
    input.phase === "dual"
      ? [...identityRoles]
      : identityRoles.filter((role) => role !== "classical")
  const fingerprintOf = (role: IdentityRole) =>
    identities.find((identity) => identity.role === role)?.fingerprint ?? role
  const correspondence =
    input.rotation?.correspondence ?? current.correspondence
  const policy: TrustPolicy = {
    type: current.type,
    version: input.rotation ? 2 : current.version,
    ...(correspondence ? { correspondence } : {}),
    origin: current.origin,
    epoch: current.epoch + 1,
    phase: input.phase,
    predecessor: { epoch: current.epoch, sha256: input.anchor.sha256 },
    issued: input.issued,
    expires: input.expires,
    identities,
    artifacts: current.artifacts.map((artifact) => ({
      path: artifact.path,
      signers,
      signatures: Object.fromEntries(
        signers
          .filter((role) => role !== "classical")
          .map((role) => [
            role,
            artifactSignaturePath(artifact.path, fingerprintOf(role)),
          ])
      ),
    })),
    policySigners: [...identityRoles],
  }
  const parsed = parsePolicy(new TextEncoder().encode(serializePolicy(policy)))
  const problems = weakenings(current, policy)
  if (problems.length > 0) {
    throw new Error(
      `the planned policy weakens the pinned one: ${problems.join("; ")}`
    )
  }
  files.set(policyPath(policy.epoch), parsed.bytes)

  const previousFiles = new Map<string, Uint8Array>()
  for (const [path, bytes] of input.rotation?.candidateFiles ?? []) {
    const previous = await input.reader?.read(path)
    if (!previous) throw new Error(`missing published predecessor ${path}`)
    previousFiles.set(path, previous)
    files.set(path, bytes)
  }
  const policySigners = requiredPolicySigners(current, policy)
  const steps: SigningStep[] = [...policySigners.values()].map((signer) => ({
    signer,
    input: policyPath(policy.epoch),
    output: policySignaturePath(policy.epoch, signer.fingerprint),
  }))
  for (const artifact of policy.artifacts) {
    const before = current.artifacts.find((a) => a.path === artifact.path)
    const wrapper =
      files.get(artifact.path) ?? (await input.reader?.read(artifact.path))
    for (const [role, output] of Object.entries(artifact.signatures)) {
      const signer = identities.find((identity) => identity.role === role)
      if (!signer || !output) continue
      if (before?.signatures[signer.role] === output && input.reader) {
        const previous = await input.reader.read(output)
        if (previous) {
          const certificate = files.get(signer.certificate)
          if (wrapper && certificate) {
            const result = await input.checker.verifyDetached(
              signer.role,
              certificate,
              wrapper,
              previous
            )
            if (
              result.kind === "unavailable" ||
              result.kind === "disagreement"
            ) {
              throw new Error(`${output}: ${result.detail}`)
            }
            if (
              result.kind === "valid" &&
              result.signers.includes(signer.fingerprint)
            )
              continue
          }
          previousFiles.set(output, previous)
        }
      }
      steps.push({ signer, input: artifact.path, output })
    }
  }
  return { policy: parsed, files, steps, previousFiles }
}

export function overlaySite(staging: string, base: string): SiteReader {
  return overlay(localSite(staging), localSite(base))
}

export async function writeStaging(staging: string, plan: Plan) {
  for (const [path, bytes] of plan.previousFiles) {
    const target = join(staging + ".work", "previous", path)
    await mkdir(dirname(target), { recursive: true, mode: 0o700 })
    await writeFile(target, bytes, { flag: "wx", mode: 0o400, flush: true })
  }
  for (const [path, bytes] of plan.files) {
    const target = join(staging, path)
    await mkdir(dirname(target), { recursive: true, mode: 0o755 })
    await writeFile(target, bytes, { flag: "wx", mode: 0o644 })
  }
  for (const step of plan.steps) {
    await mkdir(dirname(join(staging, step.output)), {
      recursive: true,
      mode: 0o755,
    })
  }
}

function quote(value: string): string {
  return `'${value.replaceAll("'", `'\\''`)}'`
}

type SecretKeyRole = Exclude<IdentityRole, "classical">

type SecretKeyPaths = Readonly<
  Partial<Record<SecretKeyRole, string | undefined>>
>

const secretKeyFlags: Readonly<Record<SecretKeyRole, string>> = {
  composite: "composite-key",
  "hash-based": "hash-key",
}

export type KeyPaths = {
  readonly incoming: SecretKeyPaths
  readonly outgoing?: SecretKeyPaths
  readonly classicalSubkeys?: {
    readonly incoming?: string | undefined
    readonly outgoing?: string | undefined
  }
}

function keyFor(
  role: SecretKeyRole,
  fingerprint: string,
  outgoing: boolean,
  keys: KeyPaths
): string {
  const chosen = (outgoing ? keys.outgoing : keys.incoming)?.[role]
  if (!chosen) {
    const flag = `--${outgoing ? "outgoing-" : ""}${secretKeyFlags[role]}`
    throw new Error(
      `the ${outgoing ? "outgoing " : ""}${role} key ${fingerprint.slice(0, 16)} must sign; pass its file with ${flag}`
    )
  }
  return resolve(chosen)
}

export type FrozenInputs = ReadonlyMap<string, string>

type ScriptStep = {
  readonly command: (target: string) => string
  readonly output: string
  readonly live?: string | undefined
  readonly frozen?: string | undefined
  readonly certificate?: string | undefined
}

function passwordVariable(signer: PolicyIdentity): string {
  return `pqc_password_${signer.fingerprint.slice(0, 16)}`
}

function sopSign(key: string, source: string, signer: PolicyIdentity) {
  return (target: string) =>
    `sqop sign --with-key-password=@FD:3 ${quote(key)} < ${quote(source)} > ${target} 3< <(printf %s "$${passwordVariable(signer)}")`
}

export type ScriptOptions = {
  readonly lockRoot: string
  readonly pin?: FrozenPin | undefined
  readonly passwordInput?: string | undefined
}

export type FrozenPin = { readonly frozen: string; readonly live: string }

export type CheckedPin = { readonly live: string; readonly bytes: Uint8Array }

export async function checkedPin(
  anchorDirectory: string,
  loaded: ParsedPolicy
): Promise<CheckedPin> {
  const live = join(resolve(anchorDirectory), "pin.json")
  const bytes = await readFile(live)
  let pin: AnchorPin | undefined
  try {
    pin = parsePin(bytes.toString("utf8"))
  } catch {
    pin = undefined
  }
  if (pin?.epoch !== loaded.policy.epoch || pin.sha256 !== loaded.sha256) {
    throw new Error(
      `${live} no longer names epoch ${loaded.policy.epoch} (${loaded.sha256}), the policy these commands were derived from; nothing was printed, run the command again`
    )
  }
  return { live, bytes }
}

export async function freezePin(
  work: string,
  pin: CheckedPin
): Promise<FrozenPin> {
  const frozen = join(resolve(work), "pin.json")
  await writeFile(frozen, pin.bytes, { flag: "wx", mode: 0o400 })
  return { frozen, live: pin.live }
}

function unchanged(frozen: string, live: string, consequence: string) {
  return `cmp -s ${quote(frozen)} ${quote(live)} || { echo ${quote(`${live} changed after it was verified; ${consequence}`)} >&2; exit 1; }`
}

function signingScript(
  work: string,
  signers: readonly PolicyIdentity[],
  steps: readonly ScriptStep[],
  removeWorkWhenDone: boolean,
  options: ScriptOptions
): string[] {
  const unique = [
    ...new Map(signers.map((signer) => [signer.fingerprint, signer])).values(),
  ]
  const lock = join(resolve(options.lockRoot), signingLockName)
  const removeWork = removeWorkWhenDone ? ' "$pqc_work"' : ""
  const lines = [
    ...(removeWorkWhenDone
      ? [`pqc_work=${quote(work)}`, `trap 'rm -rf -- "$pqc_work"' EXIT`]
      : []),
    `pqc_lock=${quote(lock)}`,
    `( set -o noclobber; echo $$ > "$pqc_lock" ) 2>/dev/null || { echo ${quote(`${lock} exists: a renewal, signing or finalize is running, or one was interrupted; nothing was signed`)} >&2; exit 1; }`,
    `trap '${removeWorkWhenDone ? 'rm -rf -- "$pqc_work"; ' : ""}rm -f -- "$pqc_lock"' EXIT`,
    `pqc_run="$(mktemp -d ${quote(`${work}/run.XXXXXX`)})" || exit 1`,
    `trap 'rm -rf -- "$pqc_run"${removeWork}; rm -f -- "$pqc_lock"' EXIT`,
  ]
  const inputs = new Map<string, string>()
  if (options.pin) inputs.set(options.pin.live, options.pin.frozen)
  for (const step of steps) {
    if (step.live && step.frozen) inputs.set(step.live, step.frozen)
  }
  for (const [live, frozen] of inputs) {
    lines.push(unchanged(frozen, live, "nothing was signed"))
  }
  const input = options.passwordInput ?? "/dev/tty"
  for (const signer of unique) {
    lines.push(
      `IFS= read -rs -p ${quote(`${signer.role} key ${signer.fingerprint.slice(0, 16)} password: `)} ${passwordVariable(signer)} < ${quote(input)} || exit 1`,
      "echo"
    )
  }
  steps.forEach((step, index) => {
    const target = `"$pqc_run/${index}.sig"`
    const output = quote(step.output)
    lines.push(`${step.command(target)} || exit 1`)
    if (step.certificate && step.frozen) {
      lines.push(
        `sqop verify ${target} ${quote(step.certificate)} < ${quote(step.frozen)} > /dev/null || { echo ${quote(`the new signature for ${step.output} does not verify against ${step.certificate}, the certificate the pinned policy names; it and the outputs after it were not replaced`)} >&2; exit 1; }`
      )
    }
    if (step.live && step.frozen) {
      lines.push(
        unchanged(
          step.frozen,
          step.live,
          `${step.output} and the outputs after it were not replaced; rerun the whole script`
        )
      )
    }
    lines.push(
      `{ [ ! -d ${output} ] && mv -- ${target} ${output} && [ -f ${output} ]; } || exit 1`
    )
  })
  if (unique.length > 0) {
    lines.push(
      `unset ${unique.map((signer) => passwordVariable(signer)).join(" ")}`
    )
  }
  return lines
}

export function signingCommands(
  plan: Plan,
  staging: string,
  site: string,
  keys: KeyPaths,
  work: string,
  frozen: FrozenInputs,
  current: TrustPolicy | undefined,
  options: ScriptOptions
): string[] {
  const stagingDir = resolve(staging)
  const siteDir = resolve(site)
  const incoming = new Set(
    plan.policy.policy.identities.map((identity) => identity.fingerprint)
  )
  const signers: PolicyIdentity[] = []
  const steps = plan.steps.map((step): ScriptStep => {
    const onSite = !step.input.startsWith("/crypto/")
    const frozenInput = frozen.get(step.input)
    if (!frozenInput) {
      throw new Error(`${step.input} has no verified copy to sign`)
    }
    const source = frozenInput
    const live = join(
      onSite && !plan.files.has(step.input) ? siteDir : stagingDir,
      step.input
    )
    const output = join(stagingDir, step.output)
    if (step.signer.role === "classical") {
      const profile = step.signer.classicalProfile
      const selected =
        (incoming.has(step.signer.fingerprint)
          ? keys.classicalSubkeys?.incoming
          : keys.classicalSubkeys?.outgoing) ??
        profile?.signingKeys[0] ??
        step.signer.fingerprint
      if (
        profile
          ? !profile.signingKeys.includes(selected.toLowerCase())
          : selected.toLowerCase() !== step.signer.fingerprint
      ) {
        throw new Error(
          `signing key ${selected} is outside the classical profile`
        )
      }
      return {
        command: (target) =>
          `gpg --digest-algo ${gpgClassicalDigest} --local-user ${selected.toUpperCase()}! --no-textmode --detach-sign --armor --output ${target} ${quote(source)}`,
        output,
        live,
        frozen: frozenInput,
      }
    }
    const outgoing =
      !incoming.has(step.signer.fingerprint) &&
      Boolean(
        current?.identities.some(
          (identity) => identity.fingerprint === step.signer.fingerprint
        )
      )
    signers.push(step.signer)
    return {
      command: sopSign(
        keyFor(step.signer.role, step.signer.fingerprint, outgoing, keys),
        source,
        step.signer
      ),
      output,
      live,
      frozen: frozenInput,
    }
  })
  return signingScript(resolve(work), signers, steps, false, options)
}

export function resignCommands(
  policy: TrustPolicy,
  site: string,
  keys: KeyPaths,
  work: string,
  frozen: FrozenInputs,
  only: string | undefined,
  options: ScriptOptions
): string[] {
  const siteDir = resolve(site)
  const steps: ScriptStep[] = []
  const signers: PolicyIdentity[] = []
  for (const artifact of policy.artifacts) {
    if (only && artifact.path !== only) continue
    const frozenInput = frozen.get(artifact.path)
    for (const [role, output] of Object.entries(artifact.signatures)) {
      const signer = policy.identities.find(
        (identity) => identity.role === role
      )
      if (!output || !signer) continue
      if (!frozenInput) {
        throw new Error(`${artifact.path} has no verified copy to sign`)
      }
      if (signer.role === "classical") {
        throw new Error(
          `the classical key ${signer.fingerprint.slice(0, 16)} must sign ${output}; it signs with gpg on its card, and pqc resign prints commands only for the files passed with --composite-key and --hash-key`
        )
      }
      signers.push(signer)
      steps.push({
        command: sopSign(
          keyFor(signer.role, signer.fingerprint, false, keys),
          frozenInput,
          signer
        ),
        output: join(siteDir, output),
        live: join(siteDir, artifact.path),
        frozen: frozenInput,
        certificate: join(siteDir, signer.certificate),
      })
    }
  }
  if (steps.length === 0) return []
  return signingScript(resolve(work), signers, steps, true, options)
}

export async function freezeInputs(
  work: string,
  verified: ReadonlyMap<string, Uint8Array>,
  policy?: ParsedPolicy
): Promise<FrozenInputs> {
  await mkdir(join(work, "inputs"), { mode: 0o700 })
  const frozen = new Map<string, string>()
  let index = 0
  const inputs = new Map(verified)
  if (policy) inputs.set(policyPath(policy.policy.epoch), policy.bytes)
  for (const [path, bytes] of inputs) {
    const file = join(resolve(work), "inputs", `${index}${extname(path)}`)
    await writeFile(file, bytes, { flag: "wx", mode: 0o400 })
    frozen.set(path, file)
    index += 1
  }
  return frozen
}

export async function requireClassicallySigned(
  paths: readonly string[],
  reader: SiteReader,
  classicalCertificate: Uint8Array,
  checker: Checker,
  profile?: ClassicalProfile
): Promise<Map<string, Uint8Array>> {
  const verified = new Map<string, Uint8Array>()
  for (const path of new Set(paths)) {
    const bytes = await reader.read(path)
    if (!bytes) throw new Error(`${path} is missing; nothing to sign`)
    const outcome = await checker.verifyClearsigned(classicalCertificate, bytes)
    if (outcome.kind !== "valid") {
      throw new Error(
        `refusing to print signing commands for ${path}: it is not a clearsigned statement that verifies against fiona.asc (${outcome.detail})`
      )
    }
    if (
      outcome.hashAlgorithm !== classicalSignatureHash ||
      (profile && !classicalSignatureAllowed(profile, outcome))
    ) {
      throw new Error(
        `${path}: unauthorized classical signing subkey or digest`
      )
    }
    verified.set(path, bytes)
  }
  return verified
}

export async function verifyStaging(
  staging: string,
  site: string,
  anchor: ParsedPolicy,
  checker: Checker,
  now: Date
): Promise<Evaluation> {
  return evaluate({ anchor, reader: overlaySite(staging, site), checker, now })
}

async function stagedFiles(root: string, dir = root): Promise<string[]> {
  const found: string[] = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) found.push(...(await stagedFiles(root, full)))
    else if (entry.isFile()) found.push(`/${relative(root, full)}`)
    else throw new Error(`${full} is neither a file nor a directory`)
  }
  return found.sort()
}

async function refuseSymlinks(root: string, path: string) {
  let current = root
  for (const segment of dirname(path).split("/").filter(Boolean)) {
    current = join(current, segment)
    try {
      if ((await lstat(current)).isSymbolicLink()) {
        throw new Error(`${current} is a symbolic link`)
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return
      throw error
    }
  }
}

function expectedFiles(
  current: TrustPolicy,
  next: TrustPolicy
): ReadonlySet<string> {
  const exact = new Set<string>([policyPath(next.epoch)])
  if (next.version === 2) {
    exact.add("/fiona.asc")
    for (const artifact of next.artifacts) exact.add(artifact.path)
  }
  for (const identity of next.identities) exact.add(identity.certificate)
  for (const artifact of next.artifacts) {
    for (const output of Object.values(artifact.signatures)) {
      if (output) exact.add(output)
    }
  }
  for (const fingerprint of requiredPolicySigners(current, next).keys()) {
    exact.add(policySignaturePath(next.epoch, fingerprint))
  }
  return exact
}

const leftover =
  /\.(?:tmp-\d+|partial|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.tmp)$/u

async function leftovers(dir: string): Promise<string[]> {
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true, recursive: true })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return []
    throw error
  }
  return entries
    .filter((entry) => leftover.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name))
    .sort()
}

export type FinalizeInput = {
  readonly staging: string
  readonly site: string
  readonly anchorDir: string
  readonly lockRoot: string
  readonly checker: Checker
  readonly now: Date
  readonly beforePin?: ((pinned: ParsedPolicy) => Promise<void>) | undefined
}

export type FinalizeDeps = {
  readonly evaluate: typeof evaluate
  readonly runGate: typeof runGate
  readonly loadAnchor: (dir: string) => ParsedPolicy
  readonly loadRoot: (dir: string) => ParsedPolicy
}

export type FinalizeResult = {
  readonly kind: "promoted" | "already finalized"
  readonly epoch: number
  readonly files: readonly string[]
}

function releaseProblems(findings: Evaluation["findings"]): string {
  return findings
    .filter(
      (finding) =>
        finding.severity === "error" || finding.code === "STATEMENT_ENDED"
    )
    .map((finding) => `${finding.code} ${finding.subject}`)
    .join(", ")
}

async function siteVerifies(
  input: FinalizeInput,
  deps: FinalizeDeps,
  pinned: ParsedPolicy,
  root: ParsedPolicy
): Promise<string | undefined> {
  const gate = await deps.runGate(
    input.site,
    pinned,
    input.checker,
    input.now,
    root
  )
  return (
    releaseProblems(gate.findings) || (gate.ok ? undefined : "the gate failed")
  )
}

const defaultFinalizeDeps: FinalizeDeps = {
  evaluate,
  runGate,
  loadAnchor,
  loadRoot,
}

export async function finalizeStaging(
  input: FinalizeInput,
  deps: FinalizeDeps = defaultFinalizeDeps
): Promise<FinalizeResult> {
  return withSigningLock(input.lockRoot, async () => {
    const anchor = deps.loadAnchor(input.anchorDir)
    const root = deps.loadRoot(input.anchorDir)
    const files = await stagedFiles(input.staging)
    const unfinished = [
      ...files
        .filter((path) => leftover.test(path))
        .map((path) => join(input.staging, path)),
      ...(await leftovers(join(input.site, "crypto"))),
      ...(await leftovers(input.anchorDir)),
    ]
    if (unfinished.length > 0) {
      throw new Error(
        `unfinished output from an interrupted run: ${unfinished.join(", ")}; delete each file, rerun its signing command if it was a signature, and finalize again`
      )
    }
    const staged = localSite(input.staging)
    const pinnedEpoch = anchor.policy.epoch
    const target = pinnedEpoch + 1
    if (!files.includes(policyPath(target))) {
      const stagedPinned = files.includes(policyPath(pinnedEpoch))
        ? await staged.read(policyPath(pinnedEpoch))
        : undefined
      if (stagedPinned && sha256Hex(stagedPinned) === anchor.sha256) {
        const failure = await siteVerifies(input, deps, anchor, root)
        if (failure) {
          throw new Error(
            `epoch ${pinnedEpoch} is pinned, but the site does not verify from epoch ${root.policy.epoch} to it: ${failure}`
          )
        }
        return { kind: "already finalized", epoch: pinnedEpoch, files }
      }
      throw new Error(
        `the staging holds no policy for epoch ${target}, the successor of the pinned epoch ${pinnedEpoch}; it is a stale or foreign plan, and the pin is left as it is`
      )
    }
    const policyBytes = await staged.read(policyPath(target))
    if (!policyBytes) throw new Error(`${policyPath(target)} disappeared`)
    const parsed = parsePolicy(policyBytes)
    if (!succeeds(parsed, anchor)) {
      throw new Error(
        `the staged epoch ${target} does not succeed the pinned epoch ${pinnedEpoch} (${anchor.sha256})`
      )
    }
    const expected = expectedFiles(anchor.policy, parsed.policy)
    for (const path of files) {
      if (!expected.has(path)) {
        throw new Error(
          `refusing to promote ${path}: the staged policy does not name it`
        )
      }
    }
    const contents = new Map<string, Uint8Array>([
      [policyPath(target), policyBytes],
    ])
    for (const path of files) {
      if (contents.has(path)) continue
      const bytes = await staged.read(path)
      if (!bytes) throw new Error(`${path} disappeared from the staging`)
      contents.set(path, bytes)
    }
    const site = localSite(input.site)
    const evaluation = await deps.evaluate({
      anchor: root,
      reader: overlay(
        { read: (path) => Promise.resolve(contents.get(path)) },
        site
      ),
      checker: input.checker,
      now: input.now,
    })
    const problems = releaseProblems(evaluation.findings)
    if (
      problems ||
      evaluation.status !== "authenticated" ||
      evaluation.epoch !== target ||
      evaluation.policySha256 !== parsed.sha256
    ) {
      throw new Error(
        `the staging does not verify from epoch ${root.policy.epoch} to epoch ${target}; nothing was promoted (${problems || evaluation.status})`
      )
    }
    const previous = localSite(join(input.staging + ".work", "previous"))
    const mutable = new Set(
      anchor.policy.artifacts.flatMap((artifact) =>
        Object.values(artifact.signatures)
      )
    )
    if (parsed.policy.version === 2) {
      mutable.add("/fiona.asc")
      for (const artifact of anchor.policy.artifacts) mutable.add(artifact.path)
    }
    for (const [path, bytes] of contents) {
      await refuseSymlinks(input.site, path)
      const existing = await site.read(path)
      if (existing && Buffer.compare(existing, bytes) === 0) continue
      const before = mutable.has(path) ? await previous.read(path) : undefined
      if (before && (!existing || Buffer.compare(existing, before) !== 0)) {
        throw new Error(
          `${path} changed since planning; preserve the staging and review the current sidecar`
        )
      }
      if (existing && !before) {
        throw new Error(`${path} already exists with different content`)
      }
    }
    await promoteFiles(contents, input.site, input.anchorDir, parsed)
    const failure = await siteVerifies(input, deps, parsed, root)
    if (failure) {
      throw new Error(
        `the promoted files do not verify as epoch ${target} (${failure}); the pin still names epoch ${pinnedEpoch}. Fix the cause and run finalize again`
      )
    }
    await input.beforePin?.(parsed)
    if (deps.loadAnchor(input.anchorDir).sha256 !== anchor.sha256) {
      throw new Error("the active pin changed during finalize")
    }
    await writePin(input.anchorDir, parsed)
    return { kind: "promoted", epoch: target, files }
  })
}

async function promoteFiles(
  contents: ReadonlyMap<string, Uint8Array>,
  site: string,
  anchorDir: string,
  policy: ParsedPolicy
) {
  for (const [path, bytes] of contents) {
    const target = join(site, path)
    await mkdir(dirname(target), { recursive: true })
    const temporary = `${target}.tmp-${process.pid}`
    await writeFile(temporary, bytes, { flag: "wx", flush: true })
    await rename(temporary, target)
  }
  const anchorFile = join(anchorDir, `${policy.policy.epoch}.json`)
  const anchorTemporary = `${anchorFile}.tmp-${process.pid}`
  await writeFile(anchorTemporary, policy.bytes, { flag: "wx", flush: true })
  try {
    await link(anchorTemporary, anchorFile)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error
    if (Buffer.compare(await readFile(anchorFile), policy.bytes) !== 0) {
      throw new Error(`${anchorFile} exists with different content`)
    }
  } finally {
    await unlink(anchorTemporary)
  }
}

async function writePin(anchorDir: string, policy: ParsedPolicy) {
  const pinTemporary = join(anchorDir, `pin.json.tmp-${process.pid}`)
  await writeFile(
    pinTemporary,
    `${JSON.stringify({ epoch: policy.policy.epoch, sha256: policy.sha256 })}\n`,
    { flag: "wx", flush: true }
  )
  await rename(pinTemporary, join(anchorDir, "pin.json"))
}
