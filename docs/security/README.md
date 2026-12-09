# Security documentation

This directory documents how fiona.sm's signed artifacts, post-quantum trust
policy, build environment and repository settings are secured, for the owner
and for reviewers. Procedures are run as written; references describe
current controls and are kept current; dated records keep their findings as
found and change only their status notes. The repository
[README](../../README.md#post-quantum-trust-policy) owns the pinned policy
epoch, and `bun run pqc status` prints it.

## Procedures

- [PQC_CEREMONY.md](PQC_CEREMONY.md): the owner's post-quantum signing
  ceremony, re-signing after a renewal, policy and key renewal, and key
  recovery.
- [OWNER_TRANSITION.md](OWNER_TRANSITION.md): rotating the classical signing
  key.
- [NIX_DEVELOPMENT_ENVIRONMENT.md](NIX_DEVELOPMENT_ENVIRONMENT.md): the
  project runner, its isolation and the owner ceremony shell.

## References

- [CRYPTO_BOM.md](CRYPTO_BOM.md): every cryptographic use, its key, gate and
  post-quantum status.
- [pqc-threat-model.md](pqc-threat-model.md): adversaries, invariants with
  their tests, and residual risks.
- [DEPENDENCY_DECISIONS.md](DEPENDENCY_DECISIONS.md): the OpenPGP
  implementations, crates and libraries chosen for the migration, the
  advisory exceptions, the advisory behind each npm override and the ESLint
  plugin peer ranges.
- [GITHUB_SETTINGS.md](GITHUB_SETTINGS.md): applied and deferred GitHub
  repository settings.
- [MIGRATION_READINESS_MATRIX.md](MIGRATION_READINESS_MATRIX.md): the state
  of each post-quantum migration item.

[Deployment](../deployment.md), [Cloudflare](../cloudflare.md) and the
[post manifest](../post-manifest.md) own the release pipeline, the zone
configuration and the manifest outside this directory.

## Dated records

- [DECEMBER_2026_REVIEW.md](DECEMBER_2026_REVIEW.md): the 8 December 2026
  security review, findings DEC26-001 to DEC26-015.
- [SITE_SECURITY_REVIEW.md](SITE_SECURITY_REVIEW.md): the 5 and 6 December
  2026 site reviews, findings F1 to F23.
- [TRANSITION_REVIEW.md](TRANSITION_REVIEW.md): the 5 December 2026 review of
  the signing transition.
- [DECEMBER_5_TRANSITION.md](DECEMBER_5_TRANSITION.md): the 5 December 2026
  key transition evidence. A published post cites it by URL, so its path is
  fixed.
- [DECEMBER_2026_CRYPTO_EVIDENCE.md](DECEMBER_2026_CRYPTO_EVIDENCE.md): the
  sources on cryptanalytic claims retrieved on 3 December 2026.
