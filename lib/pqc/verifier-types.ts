import type { IdentityRole } from "@/lib/pqc/policy"

export type FindingCode =
  | "MALFORMED_POLICY"
  | "POLICY_CHAIN_BROKEN"
  | "POLICY_DOWNGRADE"
  | "POLICY_ROLLBACK"
  | "POLICY_FORK"
  | "NOT_YET_VALID"
  | "EXPIRED"
  | "NOT_YET_ACTIVE"
  | "ARTIFACT_MISSING"
  | "ARTIFACT_ROLLBACK"
  | "AMBIGUOUS_REVISION"
  | "WRONG_SUBJECT"
  | "STATEMENT_ENDED"
  | "UNSUPPORTED_ARTIFACT"
  | "MISSING_SIGNATURE"
  | "INVALID_SIGNATURE"
  | "UNKNOWN_KEY"
  | "CERTIFICATE_MISSING"
  | "CERTIFICATE_MISMATCH"
  | "MALFORMED_CERTIFICATE"
  | "UNSUPPORTED_ALGORITHM"
  | "VERIFIER_UNAVAILABLE"
  | "IMPLEMENTATION_DISAGREEMENT"
  | "CLOCK_REGRESSION"
  | "STATE_ORIGIN"
  | "NO_LOCAL_HISTORY"

export class VerifierUnavailableError extends Error {
  override name = "VerifierUnavailableError"
}

export type Finding = {
  readonly code: FindingCode
  readonly severity: "error" | "notice"
  readonly subject: string
  readonly detail: string
}

type CertificateKey = {
  readonly fingerprint: string
  readonly algorithmId: number
  readonly version?: number | undefined
  readonly primary?: boolean | undefined
  readonly curveOid?: string | null | undefined
  readonly bindingHash?: number | undefined
  readonly backSignatureHashes?: readonly number[] | undefined
  readonly revocation?: string | undefined
  readonly alive?: boolean | undefined
  readonly signing: boolean
  readonly certification: boolean
  readonly encryption: boolean
  readonly expires?: string | null | undefined
}

export type CertificateFacts = {
  readonly fingerprint: string
  readonly version: number
  readonly packetKeyCount?: number | undefined
  readonly unknownComponentCount?: number | undefined
  readonly uidBindingHashes?: readonly number[] | undefined
  readonly keys: readonly CertificateKey[]
  readonly userIds?: readonly string[] | undefined
}

export type SignatureOutcome =
  | {
      readonly kind: "valid"
      readonly signers: readonly string[]
      readonly signingFingerprint?: string | undefined
      readonly hashAlgorithm?: number | undefined
      readonly createdAt?: string | undefined
    }
  | { readonly kind: "invalid"; readonly detail: string }
  | { readonly kind: "unavailable"; readonly detail: string }
  | { readonly kind: "disagreement"; readonly detail: string }

export type ClearsignedOutcome =
  | (SignatureOutcome & { readonly kind: "valid" } & {
      readonly createdAt: string
    })
  | Exclude<SignatureOutcome, { readonly kind: "valid" }>

export type Checker = {
  inspectCertificate(
    role: IdentityRole,
    certificate: Uint8Array,
    at?: Date
  ): Promise<CertificateFacts>
  verifyDetached(
    role: IdentityRole,
    certificate: Uint8Array,
    data: Uint8Array,
    signature: Uint8Array
  ): Promise<SignatureOutcome>
  verifyClearsigned(
    certificate: Uint8Array,
    artifact: Uint8Array
  ): Promise<ClearsignedOutcome>
  clearsignedText(artifact: Uint8Array): Promise<string>
}

export type SiteReader = {
  read(path: string): Promise<Uint8Array | undefined>
}

export type ArtifactRecord = {
  readonly sha256: string
  readonly signedAt: Readonly<Partial<Record<IdentityRole, string>>>
}

export type VerifierState = {
  readonly epoch: number
  readonly policySha256: string
  readonly artifacts: Readonly<Record<string, ArtifactRecord>>
} & (
  | { readonly version: 1 }
  | {
      readonly version: 2
      readonly origin: string
      readonly observedAt: string
    }
)
