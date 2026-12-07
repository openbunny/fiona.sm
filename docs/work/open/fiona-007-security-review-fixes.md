# Apply the 6 December security review fixes

- ID: fiona-007
- Type: task
- Priority: high
- Status: blocked
- Assignee: owner
- Updated: 2026-12-07

## Purpose

Close the findings of the 6 December security review. The dispositions are in
[the site security review](../../security/SITE_SECURITY_REVIEW.md#2026-12-06-review).
The repository-side fixes are committed; the items below need the owner's
settings or work in the resume repository.

## Dependencies

[fiona-006](fiona-006-ci-cache.md) owns the Nix cache design, which the owner
kept for `release` and `verify` on 7 December 2026 (F2).

## Acceptance

- [x] Repository-side fixes for F1, F3–F7, F9–F18, F20, F22 and F23 pass the checks under Verification.
- [x] The owner decides F1, F2, F4, F5, F7 and F8 (7 December 2026; [protection proposal](../../security/GITHUB_PROTECTION_PROPOSAL.md#owner-decisions-7-december-2026)).
- [x] The owner reviews and commits the staged change (`ccc38ca`).
- [x] The owner turns off Network Error Logging and Speed Brain for the zone (F7); on 7 December 2026 `/`, `/blog` and `/canary` returned no `NEL`, `Report-To` or `Speculation-Rules` header to curl.
- [ ] The resume workflow opens a pull request under a non-personal commit identity (F5, F8).
- [ ] The owner applies setting 1 of the protection proposal, after its read-only checks confirm that only the owner holds the admin role (F4).
- [ ] The owner applies the ruleset on `main` and the `production` branch policy of the protection proposal; merge settings and Actions policy are deferred (moved from fiona-005, 7 December 2026).
- [ ] A hosted CI run passes `signature`, which needs `gpg` and `gpgconf` in the runner image.

## Current position

All repository-side fixes are committed. F19 (direnv evaluates a
checked-out branch's flake) and F21 (classes the export privacy scan misses)
are recorded but not changed. The owner deferred the GitHub settings on
7 December 2026; apply them after the proposal's read-only admin-role checks.
The resume workflow's pull-request identity needs work in the resume
repository. Next action: a hosted CI run that passes `signature`.

## Evidence

The review and per-finding evidence were kept outside source; the dispositions
table in the site security review summarizes them.

## Verification

Passed, in the Nix agent shell: `bun run build:cloudflare` (verify-asc, build,
manifest verify, pqc gate); every `just check` gate except vitest; `vitest run`
alone (187 files, 2219 tests); `just pqc-fixtures` (15 owner-signed-head cases,
21 integration tests). Under a host load average near 190, `just check`'s
parallel vitest run failed only on 5 s test timeouts. Not run: `just quality`,
Playwright, `just actions-events` (needs Docker) and any hosted CI run.
