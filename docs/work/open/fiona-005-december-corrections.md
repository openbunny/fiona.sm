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
- [x] The owner signed the first manifest candidate and both post-quantum sidecars; `03b062d` deployed green.
- [x] The owner signed revision `a2096078…` and both sidecars; `9409abdcf407` deployed and its signatures verify live.
- [x] Every post's reference list shows each entry's citation number.
- [ ] The owner signs revision `531984fa…` and both sidecars, and the release build passes.
- [x] The owner chose `every-listed` custody for the renewal due 2027-01-03.
- [ ] The owner confirms `every-listed` at signing time and renews with `--custody every-listed`.
- [x] `deploy` refuses a head not signed by the owner's subkey `F39854405552A54D3503D0F65E86E684E851380C`.
- [ ] The owner commits that key's public certificate at `.github/owner-commit-signing-key.asc`.
- [ ] The owner applies the ruleset on `main` and the `production` branch policy; merge settings and Actions policy are deferred.

## Current position

Commit `9409abdcf407`, signed by the owner, published `post-quantum-ssh` at
revision `a2096078…`; the live article text, `posts.asc` and both post-quantum
signatures verified against the deployed site before 16:26 utc. A proofread of
the live page found the reference lists on every post unnumbered and text
faults in that revision, including a reading window that ended before the nsa
advisory was read. The working tree numbers every reference list and revises
the post; an independent check of each changed sentence found no factual
error, and its wording corrections are applied. The revision needs a new
manifest signature and both post-quantum sidecars before it is committed. The
frozen review directory is `~/.fiona-review-2026-12-06/signing/candidate-8/`
on the owner's Mac, outside the checkout; the commands follow
[the manifest procedure](../../post-manifest.md#regenerating-and-signing).

| Input                                                                  | SHA-256                                                            |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `candidate-8/manifest.txt`, the unsigned plaintext (`reviewed_sha256`) | `eb967e20972a050e00c0e7a074c78228796ff0021db04018bbef5e986465f492` |
| `candidate-8/html.sha256`, the frozen blog HTML list                   | `76dcc592fe1a680efbb5cfc75183b643050937cff624df3b0375d303694fc031` |
| `post-quantum-ssh` article text, companion and new archive             | `531984fa9bb7972a8197926b5e8e7e6fe4e8c60d502018a82f1118d55638ef67` |

The plaintext differs from the signed body at `9409abdcf407` in one line, the
`post-quantum-ssh` digest. The archives of `eb5af341…` and `a2096078…` stay
published unchanged. Any change to a post's source invalidates these inputs:
rebuild, regenerate and review before signing.

## Requirements

| Item                                      | Status                               | Evidence and files                                                                                                                                                                                                                   |
| ----------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Citation graph                            | implemented                          | `lib/blog/citation-collector.ts`, `components/blog/post-article.tsx`, all `app/blog/*/page.tsx`; `tests/unit/reference-graph.build-output.test.ts`; `e2e/citations.spec.ts`                                                          |
| Signed numbering of the migration article | implemented, owner decision          | `citationNumbering` reproduces revision `ce4839cb…`                                                                                                                                                                                  |
| Trust-anchor wording                      | implemented                          | `lib/pqc/summary.ts`, `components/canary/post-quantum-*.tsx`, `app/blog/verify-posts/post-quantum-section.tsx`, `README.md`, `public/humans.txt`, `cli/pqc.ts`, `docs/security/pqc-threat-model.md`, `docs/security/PQC_CEREMONY.md` |
| Missing or corrupt monitoring state       | verified unchanged                   | `--require-existing-state` fails on a missing file; a corrupt file fails the strict parse; the remote policy never replaces `--trust-anchor`                                                                                         |
| Security presentation                     | implemented                          | `components/canary/canary-facts.tsx`, `signature-requirements.tsx`, `trust-summary.tsx`                                                                                                                                              |
| Canary scope and renewal draft            | implemented, owner assertion pending | `components/canary/custody-scope.tsx`, `lib/canary/statement-scope.ts`, `lib/renew/canary-text.ts`, `cli/canary.ts --custody`                                                                                                        |
| SSH follow-up                             | revised, signature pending           | `app/blog/post-quantum-ssh/`, `lib/blog/posts.ts`, `public/posts/post-quantum-ssh.txt` and its archive                                                                                                                               |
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

For the revised candidate, on the signed tree: `just cloudflare-build
quality` passed, with the manifest and the post-quantum gate verifying and
2,083 tests; the Playwright suite passed 390 tests against the export.

Pending: the signatures and release of revision `531984fa…`, and post-deployment
read-only checks.
