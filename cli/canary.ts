import { Command, InvalidArgumentError, Option } from "commander"
import { consola } from "consola"

import { type Custody, custodyChoices } from "@/lib/canary/statement-scope"
import type { SigningOptions } from "@/lib/renew/signing-profile"
import { renewCanary } from "@/lib/renew/canary-renew"
import { maxRenewDays, parseRenewDays } from "@/lib/renew/renew-days"

function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function parseDays(value: string): number {
  try {
    return parseRenewDays(value)
  } catch (error) {
    throw new InvalidArgumentError(toErrorMessage(error))
  }
}

const log = consola.withTag("canary")

const program = new Command()
  .name("canary")
  .description("Renew the OpenPGP key canary using a YubiKey")

program
  .command("renew")
  .description("Clearsign a new statement with the OpenPGP card (PIN + touch)")
  .option(
    "--days <n>",
    `Days until renew-by (1-${maxRenewDays})`,
    parseDays,
    30
  )
  .option("--dry-run", "Print plaintext without signing")
  .option("--rotate", "Allow a signing key whose fingerprint differs")
  .option(
    "--candidate-root <dir>",
    "Separate private copy in which to prepare the new artifacts"
  )
  .option(
    "--candidate-policy <file>",
    "Reviewed candidate policy from ceremony prepare-policy"
  )
  .option(
    "--candidate-sha256 <hex>",
    "Expected SHA-256 of that candidate policy"
  )
  .option(
    "--signing-subkey <fingerprint>",
    "Exact authorized card signing subkey for a profiled identity"
  )
  .addOption(
    new Option(
      "--custody <scope>",
      "Name the policy's keys in the statement: classical keeps clause 1 about the classical key only; every-listed asserts custody of every listed private key"
    ).choices(custodyChoices)
  )
  .action(
    async (
      options: SigningOptions & {
        days: number
        dryRun?: boolean
        rotate?: boolean
        custody?: Custody
      }
    ) => {
      try {
        const output = await renewCanary({
          ...options,
          days: options.days,
          dryRun: options.dryRun === true,
          rotate: options.rotate === true,
          custody: options.custody,
          logger: log,
        })
        process.stdout.write(output.endsWith("\n") ? output : `${output}\n`)
      } catch (error) {
        log.error(toErrorMessage(error))
        process.exit(1)
      }
    }
  )

await program.parseAsync(process.argv)
