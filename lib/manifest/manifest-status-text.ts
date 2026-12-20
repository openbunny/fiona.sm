import type { ManifestLookup } from "@/lib/manifest/manifest-lookup"

export function manifestStatusText(lookup: ManifestLookup): string {
  if (lookup.kind === "absent") {
    return "This build publishes no file at /posts.asc. The checks below describe what to run once one exists."
  }

  if (!lookup.signed) {
    return "This build publishes /posts.asc unsigned: the file is plain text, not an OpenPGP message. A signature needs the key held on a YubiKey; nothing here can add one automatically."
  }

  return "This build publishes /posts.asc as a message clearsigned with the classical key the canary page verifies."
}
