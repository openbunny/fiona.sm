# Correct citations, trust-anchor guidance and publication safeguards

- ID: fiona-005
- Type: task
- Priority: high
- Status: blocked
- Assignee: owner
- Updated: 2026-12-06

## Purpose

Apply the corrections from the 6 December external review of build
`90efeda`. Restore every citation target, require an independently
authenticated trust anchor wherever the site describes one, make the
security presentation follow the validated policy, separate the canary's
historical custody wording from the keys the policy lists, publish an SSH
follow-up with corrections, and tighten local publication safeguards. No
production key, signature, policy epoch or external setting changes.

## Dependencies

- [fiona-003](fiona-003-migration-references.md): bibliography repair, implemented in the same changeset.

## Acceptance

- [x] Every exported post's citations, bibliography entries and back-links form a complete graph in initial HTML.
- [x] Signed article texts of the six published posts are unchanged.
- [x] Trust-anchor guidance requires a channel already trusted independently of this site.
- [x] `/canary` presents epoch, digest, roles, fingerprints, covered files and dates from the validated policy without claiming a visitor-side verification.
- [x] The canary page explains which key made which signature over which bytes; a next-renewal draft names the policy's keys behind an owner custody choice.
- [x] `post-quantum-ssh` is written, self-cites the exact revisions and carries the corrections.
- [x] Builds and browser tests send no telemetry or analytics; deploy checks the exact export it uploads.
- [x] A GitHub protection proposal exists; nothing in it has been applied.
- [ ] The owner signs the manifest candidate and both post-quantum sidecars, and the release build passes.
- [x] The owner chose `every-listed` custody for the renewal due 2027-01-03.
- [ ] The owner confirms `every-listed` at signing time and renews with `--custody every-listed`.
- [x] `deploy` refuses a head not signed by the owner's subkey `F39854405552A54D3503D0F65E86E684E851380C`.
- [ ] The owner commits that key's public certificate at `.github/owner-commit-signing-key.asc`.
- [ ] The owner applies the ruleset on `main` and the `production` branch policy; merge settings and Actions policy are deferred.

## Current position

The working tree holds the complete changeset for one owner commit. Before
committing, the owner signs the post manifest that adds `post-quantum-ssh`;
`bun run build:cloudflare` refuses the tree until then (manifest exit 2). The
frozen review directory is `~/.fiona-review-2026-12-06/signing/candidate-5/`
on the owner's Mac, outside the checkout; the commands follow
[the manifest procedure](../../post-manifest.md#regenerating-and-signing).

| Input                                                                  | SHA-256                                                            |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `candidate-5/manifest.txt`, the unsigned plaintext (`reviewed_sha256`) | `098f12c2e19af2caf8e980c80723fc2ea8c8d8f883929b6822aff8ce09c0e4be` |
| `candidate-5/html.sha256`, the frozen blog HTML list                   | `31f83b040799d9f3a49359da500f0e7089ea504f551c89620da0e9249aa1f39c` |
| `post-quantum-ssh` article text, companion and archive                 | `eb5af341c5f29ff52834858828790b409a4210434abe08b6d9134b1b94c2051e` |

The plaintext differs from the signed 5 December body by one added line,
the `post-quantum-ssh` entry. Any change to a post's source invalidates
these inputs: rebuild, regenerate and review before signing.

## Requirements

| Item                                      | Status                               | Evidence and files                                                                                                                                                                                                                   |
| ----------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Citation graph                            | implemented                          | `lib/blog/citation-collector.ts`, `components/blog/post-article.tsx`, all `app/blog/*/page.tsx`; `tests/unit/reference-graph.build-output.test.ts`; `e2e/citations.spec.ts`                                                          |
| Signed numbering of the migration article | implemented, owner decision          | `citationNumbering` reproduces revision `ce4839cb…`                                                                                                                                                                                  |
| Trust-anchor wording                      | implemented                          | `lib/pqc/summary.ts`, `components/canary/post-quantum-*.tsx`, `app/blog/verify-posts/post-quantum-section.tsx`, `README.md`, `public/humans.txt`, `cli/pqc.ts`, `docs/security/pqc-threat-model.md`, `docs/security/PQC_CEREMONY.md` |
| Missing or corrupt monitoring state       | verified unchanged                   | `--require-existing-state` fails on a missing file; a corrupt file fails the strict parse; the remote policy never replaces `--trust-anchor`                                                                                         |
| Security presentation                     | implemented                          | `components/canary/canary-facts.tsx`, `signature-requirements.tsx`, `trust-summary.tsx`                                                                                                                                              |
| Canary scope and renewal draft            | implemented, owner assertion pending | `components/canary/custody-scope.tsx`, `lib/canary/statement-scope.ts`, `lib/renew/canary-text.ts`, `cli/canary.ts --custody`                                                                                                        |
| SSH follow-up                             | implemented, signature pending       | `app/blog/post-quantum-ssh/`, `lib/blog/posts.ts`, `public/posts/post-quantum-ssh.txt` and its archive                                                                                                                               |
| Signed-text boundary                      | documented                           | `docs/post-manifest.md`: titles, urls, relations and back-links are outside the hashed text                                                                                                                                          |
| Draft mechanism                           | verified unchanged                   | none exists; an unsigned post stays in source and the release build refuses it, as for the 5 December follow-up                                                                                                                      |
| Effective CSP                             | verified unchanged                   | header plus per-page meta; `e2e/headers.spec.ts` inserts a script element and rewrites served HTML                                                                                                                                   |
| Telemetry and analytics                   | implemented                          | `scripts/project-environment.sh`, `playwright.config.ts`, `e2e/network-isolation.spec.ts`                                                                                                                                            |
| CI and deployment                         | implemented                          | `.github/workflows/ci.yml` checks the upload export; `canary-renewal-reminder.yml` job renamed                                                                                                                                       |
| GitHub protection                         | proposed external action             | `docs/security/GITHUB_PROTECTION_PROPOSAL.md`                                                                                                                                                                                        |
| Owner-signed deploy head                  | implemented, certificate pending     | `.github/scripts/assert-owner-signed-head.sh`, `scripts/test-owner-signed-head.sh` in `just pqc-fixtures`, `.github/workflows/ci.yml`                                                                                                |
| Robots and discoverability                | verified unchanged                   | no change to `app/robots.ts`                                                                                                                                                                                                         |

## Evidence

On 6 December 2026 `bun run pqc verify --require-current` passed for both
`--site public` and `--remote https://fiona.sm`: every classical and
post-quantum signature on `/canary.asc`, `/posts.asc` and
`/.well-known/security.txt` verified, policy
`dbfb7a75c394e71622225f0d650ebc261f621cd16e4d1904776be62ed576cc42`, epoch 1,
phase `dual`, identical digests locally and live. The anchor was the
repository pin; neither run authenticates that digest independently. The
review leads are in the owner's 6 December task; the SSH article records its
own research window.

## Verification

On 6 December in the Nix runner: `bun run check` passed (2,083 tests and
every linter); the Playwright suite passed 390 tests against the local
export; `just spelling`, `renovate`, `semgrep`, `mobile-layout`, `osv` and
`secrets-history` passed; `bun run manifest verify` reported only the
missing `post-quantum-ssh` entry (exit 2); `bun run pqc verify --site public
--require-current` authenticated the unchanged published artifacts.

Pending: the release build after the owner's signatures, and post-deployment
read-only checks.
