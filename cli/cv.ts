import { Command } from "commander"

import { exitWithError, printResult, stderrLogger } from "@/cli/shared/signing"
import { signCv } from "@/lib/publish/cv-sign"

const log = stderrLogger("cv")

const program = new Command()
  .name("cv")
  .description("Sign the published CV PDF")

program
  .command("sign")
  .description(
    "Build public/cv.pdf from the committed cv/ and write public/cv.pdf.asc, a detached signature over it by the OpenPGP card"
  )
  .option(
    "--signing-subkey <fingerprint>",
    "Full signing subkey fingerprint the policy explicitly authorizes"
  )
  .option(
    "--dry-run",
    "Build the PDF and print its file, size, SHA-512 and stamp commit, without reading the card"
  )
  .action(async (options: { signingSubkey?: string; dryRun?: boolean }) => {
    try {
      printResult(
        await signCv({
          signaturePath: "public/cv.pdf.asc",
          publicKeyPath: "public/fiona.asc",
          signingSubkey: options.signingSubkey,
          dryRun: options.dryRun === true,
          logger: log,
        })
      )
    } catch (error) {
      exitWithError(log, error)
    }
  })

await program.parseAsync(process.argv)
