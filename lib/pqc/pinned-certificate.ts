import { type PolicyIdentity, sha256Hex } from "@/lib/pqc/policy"
import type { Checker, SiteReader } from "@/lib/pqc/verifier-types"

export async function pinnedBytes(
  reader: SiteReader,
  identity: Pick<PolicyIdentity, "certificate" | "certificateSha256">
): Promise<Uint8Array> {
  const bytes = await reader.read(identity.certificate)
  if (!bytes || sha256Hex(bytes) !== identity.certificateSha256) {
    throw new Error(`${identity.certificate} differs from its pin`)
  }
  return bytes
}

export async function readPinnedCertificate(
  reader: SiteReader,
  checker: Checker,
  identity: PolicyIdentity
) {
  const bytes = await pinnedBytes(reader, identity)
  const facts = await checker.inspectCertificate(identity.role, bytes)
  if (facts.fingerprint !== identity.fingerprint) {
    throw new Error(
      `${identity.certificate} is ${facts.fingerprint}, the pinned policy names ${identity.fingerprint}`
    )
  }
  return { bytes, facts }
}
