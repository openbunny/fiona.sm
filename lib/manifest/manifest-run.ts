import {
  evaluateManifestGate,
  type ManifestGateOptions,
} from "@/lib/manifest/manifest-gate"
import {
  manifestExitCode,
  manifestStateExitCode,
  manifestStateMessages,
} from "@/lib/manifest/manifest-report"

export type ManifestRunOptions = ManifestGateOptions & {
  readonly enforced: boolean
}

export type ManifestRunResult = {
  readonly exitCode: number
  readonly messages: readonly string[]
  readonly enforced: boolean
}

export async function runManifestGate(
  options: ManifestRunOptions
): Promise<ManifestRunResult> {
  const state = await evaluateManifestGate(options)
  return {
    exitCode: options.enforced
      ? manifestStateExitCode(state)
      : manifestExitCode.clean,
    messages: manifestStateMessages(state),
    enforced: options.enforced,
  }
}
