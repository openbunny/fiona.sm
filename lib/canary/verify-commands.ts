import type { CommandStep } from "@openbunny/react"

const v4Fingerprint = /^[0-9A-F]{40}$/

export function independentFingerprintNote(subject: string): string {
  return `these commands only prove the ${subject} was signed by the key this page publishes. compare the fingerprint with a source that is not this site: keys.openpgp.org serves the key for mail@fiona.sm, and keyoxide.org/hkp/mail@fiona.sm reads it back from there. the web key directory at this domain is this site, so it can only agree with itself. the warning that the key is not certified with a trusted signature is expected. --assert-signer needs gnupg 2.4.1 or later.`
}

export const freshWorkspaceStep: CommandStep = {
  command:
    'workdir="$(mktemp -d)" && cd "$workdir" && export GNUPGHOME="$workdir/gnupg" && mkdir -m 700 "$GNUPGHOME"',
  comment:
    "work in a new, empty directory with a keyring of its own, so no file from an earlier run and no key from your own keyring takes part.",
}

export function signedTextName(file: string): string {
  return `${file}.signed.txt`
}

export function verifiedTextCommand(signer: string, file: string): string {
  const unverified = `${file}.unverified.txt`
  return `gpg --assert-signer ${signer} --output ${unverified} --decrypt ${file} && mv ${unverified} ${signedTextName(file)}`
}

export function signedFileSteps(
  base: string,
  fingerprint: string,
  file: string,
  what: string,
  fingerprintComment: string
): ReadonlyArray<CommandStep> {
  return [
    freshWorkspaceStep,
    {
      command: `curl -fsS --fail-early -O ${base}/fiona.asc -O ${base}/${file}`,
      comment: `fetch the public key and the ${what}; a failed download stops the command with an error.`,
    },
    {
      command: "gpg --import fiona.asc",
      comment: "add the key to this keyring.",
    },
    {
      command: `gpg --fingerprint ${fingerprint}`,
      comment: fingerprintComment,
    },
    {
      command: verifiedTextCommand(fingerprint, file),
      comment: `check the signature. gpg exits with an error unless the file carries a good signature by exactly this key, and only then is the signed text saved as ${signedTextName(file)}. text added before or after the signed block still passes this check and is left out of ${signedTextName(file)}, so read only that file.`,
    },
  ]
}

export const verifyNote = independentFingerprintNote("statement")

export function httpsOriginBase(origin: string, fingerprint: string): string {
  let parsed: URL
  try {
    parsed = new URL(origin)
  } catch {
    throw new Error(`Invalid origin: ${origin}`)
  }

  if (
    parsed.protocol !== "https:" ||
    (parsed.pathname !== "" && parsed.pathname !== "/") ||
    parsed.search !== "" ||
    parsed.hash !== ""
  ) {
    throw new Error(`Invalid origin: ${origin}`)
  }

  if (!v4Fingerprint.test(fingerprint)) {
    throw new Error(`Invalid fingerprint: ${fingerprint}`)
  }

  return parsed.origin
}

export function verifySteps(
  origin: string,
  fingerprint: string
): ReadonlyArray<CommandStep> {
  return [
    ...signedFileSteps(
      httpsOriginBase(origin, fingerprint),
      fingerprint,
      "canary.asc",
      "signed statement",
      "print the fingerprint and compare it with the one at the top of this page and with a source that is not this site."
    ),
    {
      command: `cat ${signedTextName("canary.asc")}`,
      comment:
        "read the statement as signed, not as this page shows it. compare the renew-by date it names with your own clock.",
    },
  ]
}

export function verifyCommands(
  origin: string,
  fingerprint: string
): ReadonlyArray<string> {
  return verifySteps(origin, fingerprint).map((step) => step.command)
}
