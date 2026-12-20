import { type Command, Option } from "commander"
import { type ConsolaInstance, consola } from "consola"

import { errorMessage } from "@/lib/error-message"

export function stderrLogger(tag: string): ConsolaInstance {
  return consola
    .create({ stdout: process.stderr, stderr: process.stderr })
    .withTag(tag)
}

export const signingSubkeyOption = () =>
  new Option(
    "--signing-subkey <fingerprint>",
    "Full signing subkey fingerprint the policy explicitly authorizes"
  )

export function withSigningOptions(command: Command): Command {
  return command
    .option(
      "--candidate-root <dir>",
      "Private candidate checkout, outside this source checkout, in which to prepare the new artifacts"
    )
    .option(
      "--candidate-policy <file>",
      "Reviewed canonical successor policy from ceremony prepare-policy"
    )
    .option("--candidate-sha256 <hex>", "Reviewed SHA-256 of that policy")
    .addOption(signingSubkeyOption())
}

export function printResult(output: string): void {
  process.stdout.write(output.endsWith("\n") ? output : `${output}\n`)
}

export function exitWithError(
  log: ConsolaInstance,
  error: unknown,
  code = 1
): never {
  log.error(errorMessage(error))
  return process.exit(code)
}
