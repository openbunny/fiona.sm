import { Command, InvalidArgumentError, Option } from "commander"

import {
  exitWithError,
  printResult,
  stderrLogger,
  withSigningOptions,
} from "@/cli/shared/signing"
import { type Custody, custodyChoices } from "@/lib/canary/statement-scope"
import { errorMessage } from "@/lib/error-message"
import type { SigningOptions } from "@/lib/renew/signing-profile"
import { renewCanary } from "@/lib/renew/canary-renew"
import { maxRenewDays, parseRenewDays } from "@/lib/renew/renew-days"

function parseDays(value: string): number {
  try {
    return parseRenewDays(value)
  } catch (error) {
    throw new InvalidArgumentError(errorMessage(error))
  }
}

const log = stderrLogger("canary")

const program = new Command()
  .name("canary")
  .description("Renew the OpenPGP key canary using a YubiKey")

withSigningOptions(
  program
    .command("renew")
    .description(
      "Clearsign a new statement with the OpenPGP card (PIN + touch)"
    )
    .option(
      "--days <n>",
      `Days until renew-by (1-${maxRenewDays})`,
      parseDays,
      30
    )
    .option("--dry-run", "Print plaintext without signing")
    .option("--rotate", "Allow a signing key whose fingerprint differs")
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
        printResult(
          await renewCanary({
            ...options,
            days: options.days,
            dryRun: options.dryRun === true,
            rotate: options.rotate === true,
            custody: options.custody,
            logger: log,
          })
        )
      } catch (error) {
        exitWithError(log, error)
      }
    }
  )

await program.parseAsync(process.argv)
