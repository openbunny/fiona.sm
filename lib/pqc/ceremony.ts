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
import { dirname, join, relative, resolve } from "node:path"

import type {
  CertificateFacts,
  Checker,
  Evaluation,
  SiteReader,
} from "@/lib/pqc/evaluate"
import { clockSkewMs, evaluate, weakenings } from "@/lib/pqc/evaluate"
import {
  type IdentityRole,
  artifactSignaturePath,
  identityRoles,
  type ParsedPolicy,
  type PolicyIdentity,
  type TrustPolicy,
  parsePolicy,
  policyPath,
  policySignaturePath,
  serializePolicy,
  sha256Hex,
} from "@/lib/pqc/policy"
import { localSite } from "@/lib/pqc/site"

export type NewIdentity = {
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
  readonly now?: Date
  readonly allowTestOnly?: boolean
}

export type SigningStep = {
  readonly signer: PolicyIdentity
  readonly input: string
  readonly output: string
}

export type Plan = {
  readonly policy: ParsedPolicy
  readonly files: ReadonlyMap<string, Uint8Array>
  readonly steps: readonly SigningStep[]
}

export function certificatePath(fingerprint: string, sha256: string) {
  return `/crypto/keys/${fingerprint}/${sha256}.asc`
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
  files: Map<string, Uint8Array>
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
  const sha256 = sha256Hex(certificate)
  const path = certificatePath(facts.fingerprint, sha256)
  files.set(path, certificate)
  return {
    role,
    fingerprint: facts.fingerprint,
    algorithm: primary.algorithmId,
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
    files
  )
  if (frozen.fingerprint !== classical.fingerprint) {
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
  const policy: TrustPolicy = {
    type: current.type,
    version: current.version,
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

  const known = new Set(
    current.identities.map((identity) => identity.fingerprint)
  )
  const policySigners = new Map<string, PolicyIdentity>()
  for (const role of current.policySigners) {
    const identity = current.identities.find((i) => i.role === role)
    if (identity) policySigners.set(identity.fingerprint, identity)
  }
  for (const identity of identities) {
    if (!known.has(identity.fingerprint)) {
      policySigners.set(identity.fingerprint, identity)
    }
  }
  const steps: SigningStep[] = [...policySigners.values()].map((signer) => ({
    signer,
    input: policyPath(policy.epoch),
    output: policySignaturePath(policy.epoch, signer.fingerprint),
  }))
  for (const artifact of policy.artifacts) {
    const before = current.artifacts.find((a) => a.path === artifact.path)
    for (const [role, output] of Object.entries(artifact.signatures)) {
      const signer = identities.find((identity) => identity.role === role)
      if (!signer || !output) continue
      const unchanged =
        known.has(signer.fingerprint) &&
        before?.signatures[role as IdentityRole] === output
      if (!unchanged) steps.push({ signer, input: artifact.path, output })
    }
  }
  return { policy: parsed, files, steps }
}

export function overlaySite(staging: string, base: string): SiteReader {
  const top = localSite(staging)
  const bottom = localSite(base)
  return {
    async read(path) {
      return (await top.read(path)) ?? bottom.read(path)
    },
  }
}

export async function writeStaging(staging: string, plan: Plan) {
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

export type KeyPaths = {
  readonly incoming: Readonly<Partial<Record<IdentityRole, string | undefined>>>
  readonly outgoing?: Readonly<
    Partial<Record<IdentityRole, string | undefined>>
  >
}

function keyFor(
  signer: PolicyIdentity,
  outgoing: boolean,
  keys: KeyPaths
): string {
  const chosen = outgoing
    ? keys.outgoing?.[signer.role]
    : keys.incoming[signer.role]
  return resolve(
    chosen ?? `/path/to/${outgoing ? "outgoing-" : ""}${signer.role}.key`
  )
}

function atomically(
  command: (target: string) => string,
  output: string
): string {
  const partial = `${output}.partial`
  return `${command(partial)} && mv ${quote(partial)} ${quote(output)}`
}

function sopSignCommand(
  key: string,
  source: string,
  output: string,
  signer: PolicyIdentity
) {
  const prompt = `${signer.role} key ${signer.fingerprint.slice(0, 16)} password: `
  return atomically(
    (target) =>
      `sqop sign --with-key-password=@FD:3 ${quote(key)} < ${quote(source)} > ${quote(target)} 3< <(read -rs -p ${quote(prompt)} p < /dev/tty; printf %s "$p")`,
    output
  )
}

export function signingCommands(
  plan: Plan,
  staging: string,
  site: string,
  keys: KeyPaths,
  current?: TrustPolicy
): string[] {
  const stagingDir = resolve(staging)
  const siteDir = resolve(site)
  const incoming = new Set(
    plan.policy.policy.identities.map((identity) => identity.fingerprint)
  )
  return plan.steps.map((step) => {
    const source = step.input.startsWith("/crypto/")
      ? join(stagingDir, step.input)
      : join(siteDir, step.input)
    const output = join(stagingDir, step.output)
    if (step.signer.role === "classical") {
      return atomically(
        (target) =>
          `gpg --local-user ${step.signer.fingerprint.toUpperCase()}! --no-textmode --detach-sign --armor --output ${quote(target)} ${quote(source)}`,
        output
      )
    }
    const outgoing =
      !incoming.has(step.signer.fingerprint) &&
      Boolean(
        current?.identities.some(
          (identity) => identity.fingerprint === step.signer.fingerprint
        )
      )
    return sopSignCommand(
      keyFor(step.signer, outgoing, keys),
      source,
      output,
      step.signer
    )
  })
}

export function resignCommands(
  policy: TrustPolicy,
  site: string,
  keys: KeyPaths,
  only?: string
): string[] {
  const siteDir = resolve(site)
  const commands: string[] = []
  for (const artifact of policy.artifacts) {
    if (only && artifact.path !== only) continue
    for (const [role, output] of Object.entries(artifact.signatures)) {
      const signer = policy.identities.find(
        (identity) => identity.role === role
      )
      if (!output || !signer) continue
      commands.push(
        sopSignCommand(
          keyFor(signer, false, keys),
          join(siteDir, artifact.path),
          join(siteDir, output),
          signer
        )
      )
    }
  }
  return commands
}

export async function requireClassicallySigned(
  paths: readonly string[],
  reader: SiteReader,
  classicalCertificate: Uint8Array,
  checker: Checker
) {
  for (const path of new Set(paths)) {
    const bytes = await reader.read(path)
    if (!bytes) throw new Error(`${path} is missing; nothing to sign`)
    const outcome = await checker.verifyClearsigned(classicalCertificate, bytes)
    if (outcome.kind !== "valid") {
      throw new Error(
        `refusing to print signing commands for ${path}: it is not a clearsigned statement that verifies against fiona.asc (${outcome.detail})`
      )
    }
  }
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

function expectedFiles(policy: TrustPolicy): (path: string) => boolean {
  const exact = new Set<string>([policyPath(policy.epoch)])
  for (const identity of policy.identities) exact.add(identity.certificate)
  for (const artifact of policy.artifacts) {
    for (const output of Object.values(artifact.signatures)) {
      if (output) exact.add(output)
    }
  }
  const signature = new RegExp(
    `^/crypto/policy/${policy.epoch}\\.json\\.[0-9a-f]{40,64}\\.sig$`,
    "u"
  )
  return (path) => exact.has(path) || signature.test(path)
}

const leftover = /\.(?:tmp-\d+|partial)$/u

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

export async function alreadyFinalized(
  staging: string,
  anchor: ParsedPolicy
): Promise<boolean> {
  try {
    const staged = await readFile(
      join(staging, policyPath(anchor.policy.epoch))
    )
    return sha256Hex(staged) === anchor.sha256
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return false
    throw error
  }
}

export async function finalize(
  staging: string,
  site: string,
  anchorDir: string,
  evaluation: Evaluation
): Promise<string[]> {
  if (evaluation.status !== "authenticated") {
    throw new Error("staging does not verify; nothing was promoted")
  }
  const files = await stagedFiles(staging)
  const unfinished = [
    ...files
      .filter((path) => leftover.test(path))
      .map((path) => join(staging, path)),
    ...(await leftovers(join(site, "crypto"))),
    ...(await leftovers(anchorDir)),
  ]
  if (unfinished.length > 0) {
    throw new Error(
      `unfinished output from an interrupted run: ${unfinished.join(", ")}; delete each file, rerun its signing command if it was a signature, and finalize again`
    )
  }
  const contents = new Map<string, Uint8Array>()
  for (const path of files) {
    contents.set(path, new Uint8Array(await readFile(join(staging, path))))
  }
  const policyBytes = contents.get(policyPath(evaluation.epoch))
  if (!policyBytes || sha256Hex(policyBytes) !== evaluation.policySha256) {
    throw new Error("the staged policy changed after verification")
  }
  const expected = expectedFiles(parsePolicy(policyBytes).policy)
  for (const [path, staged] of contents) {
    if (!expected(path)) {
      throw new Error(
        `refusing to promote ${path}: the verified policy does not name it`
      )
    }
    await refuseSymlinks(site, path)
    const existing = await localSite(site).read(path)
    if (existing && Buffer.compare(existing, staged) !== 0) {
      throw new Error(`${path} already exists with different content`)
    }
  }
  for (const [path, bytes] of contents) {
    const target = join(site, path)
    await mkdir(dirname(target), { recursive: true })
    const temporary = `${target}.tmp-${process.pid}`
    await writeFile(temporary, bytes, { flag: "wx" })
    await rename(temporary, target)
  }
  const anchorFile = join(anchorDir, `${evaluation.epoch}.json`)
  const anchorTemporary = `${anchorFile}.tmp-${process.pid}`
  await writeFile(anchorTemporary, policyBytes, { flag: "wx" })
  try {
    await link(anchorTemporary, anchorFile)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error
    if (Buffer.compare(await readFile(anchorFile), policyBytes) !== 0) {
      throw new Error(`${anchorFile} exists with different content`)
    }
  } finally {
    await unlink(anchorTemporary)
  }
  const pinTemporary = join(anchorDir, `pin.json.tmp-${process.pid}`)
  await writeFile(
    pinTemporary,
    `${JSON.stringify({ epoch: evaluation.epoch, sha256: evaluation.policySha256 })}\n`,
    { flag: "wx" }
  )
  await rename(pinTemporary, join(anchorDir, "pin.json"))
  return files
}
