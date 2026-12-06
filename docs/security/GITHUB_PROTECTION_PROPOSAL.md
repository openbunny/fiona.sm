# GitHub protection proposal

Status: **not applied**; the owner's decisions are recorded below. This document proposes repository settings for
`openbunny/fiona.sm` (the `origin` remote): a ruleset on the default branch,
merge settings, protection of the `production` environment and Actions
policy. No command in it was run, and no agent read the repository's settings
through the GitHub API. Each write below is the owner's action. The
configuration exists so that only commits that passed `check` and `e2e` reach
`main`, because every push to `main` deploys ([deployment](../deployment.md)),
and so that only `main` can use the production Cloudflare token.

## Owner decisions, 6 December 2026

| Setting                                                 | Decision                                                                         |
| ------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Ruleset on `main`                                       | adopt; the owner applies it                                                      |
| `production` deployment branch policy limited to `main` | adopt; the owner applies it                                                      |
| Required reviewer on `production`                       | none; `reviewers` stays `null`                                                   |
| Merge settings and Actions policy                       | deferred; the payloads below are not applied                                     |
| `dco` as a required check                               | not required                                                                     |
| Owner-signed head before `deploy`                       | adopted and implemented in `ci.yml`; see [commit signatures](#commit-signatures) |
| Anchor the deploy gate outside the commit               | decided 7 December 2026, below                                                   |

## Owner decisions, 7 December 2026

| Setting                                      | Decision                                                                                    |
| -------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Anchor the deploy gate outside the commit    | setting 1 of [trust root](#trust-root): only the owner updates `main`; the owner applies it |
| Renovate automerge                           | off; the owner lands each update as a signed commit                                         |
| Resume workflow                              | opens a pull request under a non-personal commit identity                                   |
| Nix Actions cache in `release` and `verify`  | kept, fallback included ([deployment](../deployment.md))                                    |
| Personal address in existing commit metadata | history not rewritten                                                                       |

## Observed state

The owner's reviewer reported on 6 December 2026, from public reads, that
`main` has no branch protection, that no repository or inherited ruleset
applies, and that `.github/workflows/ci.yml` names a `production` environment
whose approval configuration was not inspected. The environment's branch
policy, its secrets, the repository's secrets, the merge settings and the
Actions policy are unknown.

Local repository evidence, read with `git cat-file` on 6 December 2026:

- The owner's commit `e135652` carries a version 4 OpenPGP signature,
  public-key algorithm 22 (EdDSA), digest SHA-512, issuer fingerprint
  `F39854405552A54D3503D0F65E86E684E851380C` (`gpg --list-packets` in the
  runner's disposable home). That key is not the site key
  `4820FA938BA2573DE08E4FAD45B4B5460D72A034` in `public/fiona.asc`.
- Renovate's squash merge `90efeda` on `main` and its branch commit
  `3d40fff` on `renovate/knip-6.x` have committer `GitHub` and an OpenPGP
  signature with the same issuer key ID; GitHub created both
  (`platformCommit` and the since-removed `automergeStrategy: "squash"` in
  `renovate.json`).
  Whether GitHub marked them Verified was not read.
- The private resume workflow pushes unsigned commits straight to `main` as
  `fiona`, with the resume tooling's own mail address; `bac687e` and
  `a551e81` are the latest. Of its 16 commits, the 10 from 22 November 2026
  changed `.github/workflows/cv-production-smoke.yml`, `signature.txt`,
  `lib/publish/email-signature.ts` and its test rather than `public/cv.pdf`
  (`git log --name-only`). Whatever pushed them could write workflow files,
  which a `GITHUB_TOKEN` cannot. The credential's scope in GitHub's settings
  was not read.

## Check names

Each job creates its own check run. The table assumes the check run carries
the job's `name`; the last read-only command below confirms it.

| Check       | Workflow              | Runs on pull requests        | Proposed as required |
| ----------- | --------------------- | ---------------------------- | -------------------- |
| `signature` | `ci.yml`              | never (push to `main` only)  | no                   |
| `check`     | `ci.yml`              | always                       | yes                  |
| `e2e`       | `ci.yml`              | always                       | yes                  |
| `policy`    | `workflow-policy.yml` | only when its `paths` match  | no                   |
| `dco`       | `dco.yml` (reusable)  | always; skipped for Renovate | no                   |
| `release`   | `ci.yml`              | never (push to `main` only)  | no                   |
| `admit`     | `ci.yml`              | never (push to `main` only)  | no                   |
| `deploy`    | `ci.yml`              | never (push to `main` only)  | no                   |
| `verify`    | `ci.yml`              | never (push to `main` only)  | no                   |

A workflow skipped by path filtering leaves its required check pending and
blocks the merge; a job skipped by an `if:` condition reports success
([troubleshooting required status checks](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks)).
`policy` therefore cannot be required while `workflow-policy.yml` filters
pull requests by path. `dco` calls a reusable workflow whose inner job name
was not read, so its check name is unresolved; of the owner's five most recent
commits on `main`, only `f788d20` carries a `Signed-off-by` trailer, so
requiring it would block an owner pull request whose commit omits one.

The `canary renewal reminder` workflow's job was named `check` as well. A
dispatch of that workflow on a branch would add a second `check` run to the
branch head. This change renames that job to `renewal`, so `check` names only
the source job in `ci.yml`.

## Merge paths

**Owner.** The owner pushes the single signed commit to a branch and opens a
pull request, which runs `check` and `e2e` on that commit. After both pass,
the owner pushes the same commit to `main` as a fast-forward
(`git push origin <commit>:main`). `main`'s head is then the owner's signed
commit, and the push to `main` runs the release. GitHub's documentation for
protected branches states: "After all required status checks pass, any commits
must either be pushed to another branch and then merged or pushed directly to
the protected branch"
([about protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)).
The rulesets page does not repeat that sentence; see the unresolved items.

The ruleset carries no `pull_request` rule, because that rule would reject
the fast-forward push and leave only merge methods that replace the owner's
signature: a squash merge creates a commit GitHub signs, and a rebase merge
adds commits "without commit signature verification"
([about commit signature verification](https://docs.github.com/en/authentication/managing-commit-signature-verification/about-commit-signature-verification)).

**Renovate.** Renovate opens a pull request per update and merges nothing
(`renovate.json`). The owner lands an update by the owner merge path above,
as one commit the owner signs. **Squash and merge** in the interface creates
a commit GitHub signs, which `signature` refuses, so an update merged that way
blocks deploys until the owner pushes a signed commit on top of it.

**Resume workflow.** The private resume workflow pushes an unsigned commit
that changes only `public/cv.pdf` directly to `main` (observed state). CI
does not deploy that commit; it deploys with the owner's next signed commit,
and `signature` refuses that commit if an unsigned commit behind it changes
any other path or makes `public/cv.pdf` other than a regular file. The
proposed `main` ruleset below already refuses the push: its
`required_signatures` rule rejects the unsigned commit whatever its checks
report. Before the owner applies that ruleset, the workflow must sign its
commits with a key GitHub verifies or open a pull request; under
[restricted updates](#trust-root) only the pull request remains. The owner
chose the pull request on 7 December 2026.

## Ruleset on the default branch

Not applied. `POST /repos/openbunny/fiona.sm/rulesets`
([REST rulesets](https://docs.github.com/en/rest/repos/rules)):

```json
{
  "name": "main",
  "target": "branch",
  "enforcement": "active",
  "bypass_actors": [],
  "conditions": {
    "ref_name": { "include": ["~DEFAULT_BRANCH"], "exclude": [] }
  },
  "rules": [
    { "type": "deletion" },
    { "type": "non_fast_forward" },
    { "type": "required_linear_history" },
    { "type": "required_signatures" },
    {
      "type": "required_status_checks",
      "parameters": {
        "strict_required_status_checks_policy": true,
        "do_not_enforce_on_create": false,
        "required_status_checks": [
          { "context": "check", "integration_id": "UNRESOLVED_ACTIONS_APP_ID" },
          { "context": "e2e", "integration_id": "UNRESOLVED_ACTIONS_APP_ID" }
        ]
      }
    }
  ]
}
```

- `integration_id` binds each check to the GitHub Actions app, so a commit
  status or another app's check named `check` does not satisfy it. Replace the
  placeholder with the integer `app.id` that
  `GET /repos/openbunny/fiona.sm/commits/<sha>/check-runs` reports for a
  `check` run. The placeholder string makes the payload invalid until then.
- The bypass list is empty. No actor, including the owner and Renovate, may
  force-push, delete `main` or push a commit without passing checks. To
  recover from a broken rule, the owner sets the ruleset's `enforcement` to
  `disabled` with `PUT /repos/openbunny/fiona.sm/rulesets/<id>`, acts, and
  sets it back to `active`.
- `strict_required_status_checks_policy: true` requires a branch to contain
  `main`'s head before it merges, so the tested tree is the merged tree.
- `required_linear_history` admits fast-forward pushes and squash merges and
  rejects merge commits.

## Merge settings

Not applied. `PATCH /repos/openbunny/fiona.sm`:

```json
{
  "allow_squash_merge": true,
  "allow_merge_commit": false,
  "allow_rebase_merge": false,
  "allow_auto_merge": false,
  "allow_update_branch": true,
  "delete_branch_on_merge": true
}
```

Squash is the only interface merge method. Rebase merge would drop
signatures, and merge commits conflict with linear history. Auto-merge stays
off: nothing reaches `main` without the owner.

## Production environment

Not applied. Restrict deployments to `main`
([environments REST](https://docs.github.com/en/rest/deployments/environments),
[branch policies REST](https://docs.github.com/en/rest/deployments/branch-policies)):

`PUT /repos/openbunny/fiona.sm/environments/production`

```json
{
  "wait_timer": 0,
  "prevent_self_review": false,
  "reviewers": null,
  "deployment_branch_policy": {
    "protected_branches": false,
    "custom_branch_policies": true
  }
}
```

`POST /repos/openbunny/fiona.sm/environments/production/deployment-branch-policies`

```json
{ "name": "main", "type": "branch" }
```

Then clear **Allow administrators to bypass configured protection rules** in
the environment's settings page; the REST schema has no field for it
([managing environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)).
"Protected branches only" is not proposed: the documentation ties it to branch
protection rules and does not say whether a ruleset counts.

The owner chose no required reviewer. For reference, a reviewer changes the release: every deploy
waits for the owner's approval in the
Actions interface. A solo owner can approve only with
`"prevent_self_review": false`. The variant replaces `"reviewers": null` with
`[{ "type": "User", "id": UNRESOLVED_OWNER_USER_ID }]`. A wait timer adds a
delay and no decision, so it stays 0.

Environment secrets reach only jobs that reference the environment
(same page). Confirm with the read-only commands below that
`CLOUDFLARE_API_TOKEN` exists as a `production` environment secret and not as
a repository or organization secret; a repository secret of that name would
reach every job, including pull-request jobs from branches in this
repository.

## Actions policy

Not applied ([Actions permissions REST](https://docs.github.com/en/rest/actions/permissions)).

`PUT /repos/openbunny/fiona.sm/actions/permissions/workflow`

```json
{
  "default_workflow_permissions": "read",
  "can_approve_pull_request_reviews": false
}
```

Every workflow already declares `permissions: {}` and grants per job, so this
changes only a workflow added without that declaration.

Every job except `dco` runs on a Blacksmith runner label
([deployment](../deployment.md)). The owner installs the Blacksmith GitHub App
on the `openbunny` organization with access to `openbunny/fiona.sm` before
those jobs can start; until then they stay queued and nothing deploys. The
installation is an organization setting outside this repository and outside
the Actions policy below.

`PUT /repos/openbunny/fiona.sm/actions/permissions/fork-pr-contributor-approval`

```json
{ "approval_policy": "all_external_contributors" }
```

`PUT /repos/openbunny/fiona.sm/actions/permissions`

```json
{ "enabled": true, "allowed_actions": "selected", "sha_pinning_required": true }
```

`PUT /repos/openbunny/fiona.sm/actions/permissions/selected-actions`

```json
{
  "github_owned_allowed": true,
  "verified_allowed": false,
  "patterns_allowed": [
    "cachix/install-nix-action@*",
    "nix-community/cache-nix-action/*",
    "openbunny/.github/.github/workflows/reusable-dco.yml@*"
  ]
}
```

The pattern syntax for an action in a subdirectory and for a reusable
workflow was not confirmed, and an organization policy can override all four
settings. The actions that `reusable-dco.yml` itself calls were not read;
any of them outside this list would fail the `dco` job, so list them before
applying the selection. `just actions-pin` already rejects an unpinned action in the
repository's workflows; `sha_pinning_required` adds GitHub's own enforcement.

## Read-only checks for the owner

Run from an owner session; each reads and changes nothing:

```sh
gh api repos/openbunny/fiona.sm/rulesets
gh api repos/openbunny/fiona.sm/rules/branches/main
gh api repos/openbunny/fiona.sm/environments/production
gh api repos/openbunny/fiona.sm/environments/production/deployment-branch-policies
gh api repos/openbunny/fiona.sm/environments/production/secrets --jq '.secrets[].name'
gh api repos/openbunny/fiona.sm/actions/secrets --jq '.secrets[].name'
gh api repos/openbunny/fiona.sm/actions/organization-secrets --jq '.secrets[].name'
gh api repos/openbunny/fiona.sm/actions/permissions
gh api repos/openbunny/fiona.sm --jq '{visibility, allow_squash_merge, allow_merge_commit, allow_rebase_merge, allow_auto_merge}'
gh api repos/openbunny/fiona.sm/commits/main/check-runs --jq '.check_runs[] | [.name, .app.id]'
gh api repos/openbunny/fiona.sm/collaborators --jq '.[] | [.login, .role_name]'
```

## Commit signatures

`required_signatures` accepts any signature GitHub verifies: the owner's
key, GitHub's own key on squash merges and API commits, or any other key
registered to a GitHub account. It cannot require the owner's key, so it does
not establish that the owner wrote or approved `main`. GitHub stores a
verification record when a signed commit is pushed and does not re-verify it
after a key is revoked or expires (about commit signature verification). A
Verified badge is that platform record, not a check against this project's
trust policy; the canary, the post manifest and the post-quantum policy
remain the site's artifact signatures, verified by `build:cloudflare`.

GitHub lists EdDSA among its supported GPG key algorithms
([checking for existing GPG keys](https://docs.github.com/en/authentication/managing-commit-signature-verification/checking-for-existing-gpg-keys)),
which covers the owner's observed signature. GitHub's documentation does not
mention OpenPGP version 6 keys or post-quantum algorithms.

The `signature` job, which `release` and `deploy` need, refuses a head that
the owner's subkey `F39854405552A54D3503D0F65E86E684E851380C` did not sign,
and any commit since the previous one it signed that changes more than the
regular file `public/cv.pdf`. It verifies in a disposable GnuPG home against the public
certificate at `.github/owner-commit-signing-key.asc`, with the runner
image's Git and GnuPG, before any third-party action runs; `deploy` repeats
the check before its own. No secret enters CI.

## Trust root

The deploy gate is defined by the commit it gates: `ci.yml` names the job,
the fingerprint and the script, and the same tree carries the certificate
and the `flake.nix` that builds every later tool. An unsigned commit that
edits any of them disables the gate for every later head, and the owner's
next signed commit runs the edited check and deploys. An unsigned commit that
leaves them alone ships with the owner's second signed push. The gate makes
an unsigned change wait for the owner's pushes; it does not stop one.
Settings 1 and 3 below each make a deploy depend on the owner; setting 2
narrows what other writers can change. None is applied.

1. Restrict updates to `main` to the owner. A second ruleset with the
   `update` rule and the owner's role as the only bypass actor refuses every
   other push and merge to `main`, Renovate's merges and the resume
   workflow's push included. The owner then lands each Renovate update by the
   owner merge path above, as a commit the owner signs, and the resume
   workflow opens a pull request. `RepositoryRole` 5 is the repository's
   admin role; confirm with the read-only commands below that only the owner
   holds it.

   ```json
   {
     "name": "main writers",
     "target": "branch",
     "enforcement": "active",
     "bypass_actors": [
       {
         "actor_type": "RepositoryRole",
         "actor_id": 5,
         "bypass_mode": "always"
       }
     ],
     "conditions": {
       "ref_name": { "include": ["~DEFAULT_BRANCH"], "exclude": [] }
     },
     "rules": [{ "type": "update" }]
   }
   ```

2. If updates stay open to other writers, refuse their changes to the
   trust root. A push ruleset with the `file_path_restriction` rule and the
   same bypass actor refuses any push, on any branch, that changes the
   listed paths:

   ```json
   {
     "name": "trust root",
     "target": "push",
     "enforcement": "active",
     "bypass_actors": [
       {
         "actor_type": "RepositoryRole",
         "actor_id": 5,
         "bypass_mode": "always"
       }
     ],
     "rules": [
       {
         "type": "file_path_restriction",
         "parameters": {
           "restricted_file_paths": [
             ".github/**",
             "flake.nix",
             "flake.lock",
             "scripts/project-environment.sh"
           ]
         }
       }
     ]
   }
   ```

   It also refuses Renovate's github-actions branches, which change
   `.github/workflows/`, so action updates become the owner's own commits. It
   does not cover `package.json` and `bun.lock`, whose code runs in
   `release`; only setting 1 or 3 does.

3. Require the owner's approval on `production`: the reviewer variant in
   [production environment](#production-environment), with
   `"prevent_self_review": false`. Every deploy then waits for the owner in
   the Actions interface, after `release` has built the export the approval
   releases. This reverses the owner's choice of no reviewer.

The owner chose setting 1 on 7 December 2026.

## Unresolved

- Whether a ruleset's `required_status_checks` admits a direct fast-forward
  push of a commit whose checks passed on its pull request, as the protected
  branches page states for branch protection. A rejected push leaves `main`
  unchanged; it does not deploy.
- Whether the owner's signing key `F39854405552A54D3503D0F65E86E684E851380C`
  is registered on the owner's GitHub account, and whether GitHub marks the
  owner's commits Verified.
- Whether GitHub marks Renovate's branch commits Verified, which squash
  merges under `required_signatures` need.
- Whether Renovate rebases its branches when `main` moves under the strict
  status-check policy (`rebaseWhen` is unset in `renovate.json`).
- The GitHub Actions app's `integration_id` and the owner's user ID.
- The `dco` check name; DCO stays advisory by the owner's decision.
- Repository visibility and plan, which decide whether rulesets and
  environment protection are available.
- Whether `actions: write`, which `e2e` holds on pull requests so that
  pushes to `main` can save the Nix cache, is required by
  `nix-community/cache-nix-action` when it only restores. A pull-request job
  from a branch in this repository could use that permission to cancel, rerun
  or dispatch workflows and delete caches. A cache saved by a pull-request run
  belongs to its merge ref and "cannot be restored by the base branch"
  ([dependency caching](https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching)).
  `release` and `verify` restore `main`'s entries, which the owner accepted ([deployment](../deployment.md)).
- Whether Blacksmith's Actions-cache service, which serves `e2e`'s Nix cache
  on Blacksmith runners, applies the same ref scoping as GitHub's. If it does not, a pull-request run could seed the cache that `e2e` restores on `main` and falsify its results. Enable Blacksmith's branch-protected caches for this repository.
- Whether push rulesets and the `file_path_restriction` rule are available
  for this repository's plan and visibility, and whether the `openbunny`
  organization lets the repository admin role bypass a ruleset.
- The resume workflow's push credential: its type (token, deploy key or
  app) and its scope.
- Where `signature`'s walk stops. It ends at the first owner-signed ancestor,
  so an unsigned commit outside `public/cv.pdf` fails one deploy and ships
  with the owner's next push. Anchoring the walk at the commit production
  last served would refuse it on every push; that needs a record of the
  deployed commit kept outside the gated tree and a signed way for the owner
  to accept a reviewed commit.
