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
    "Write public/cv.pdf.asc, a detached signature over public/cv.pdf by the OpenPGP card"
  )
  .option(
    "--signing-subkey <fingerprint>",
    "Full signing subkey fingerprint the policy explicitly authorizes"
  )
  .option(
    "--dry-run",
    "Print the file, size and SHA-512 that would be signed, without reading the card"
  )
  .action(async (options: { signingSubkey?: string; dryRun?: boolean }) => {
    try {
      printResult(
        await signCv({
          pdfPath: "public/cv.pdf",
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
