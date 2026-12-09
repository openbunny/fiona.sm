# GitHub repository settings

This document records the GitHub settings of `openbunny/fiona.sm` (the
`origin` remote) that decide who can update `main` and which branch can use
the production Cloudflare token. Every push to `main` deploys, and the CI
check that requires the owner's signature is defined by the commit it gates
([deployment](../deployment.md#github-ci-deploys-production)), so only
settings outside the repository keep another writer's change off `main`. The
owner applies and reads every setting; agents hold no GitHub credential. The
document also carries the deferred settings and the questions that remain
open.

## Read-only checks

The owner runs these from an owner session; each reads and changes nothing.

```sh
gh api repos/openbunny/fiona.sm/rulesets
```

```sh
gh api repos/openbunny/fiona.sm/rules/branches/main
```

```sh
gh api repos/openbunny/fiona.sm/environments/production
```

```sh
gh api repos/openbunny/fiona.sm/environments/production/deployment-branch-policies
```

```sh
gh api repos/openbunny/fiona.sm/environments/production/secrets --jq '.secrets[].name'
```

```sh
gh api repos/openbunny/fiona.sm/actions/secrets --jq '.secrets[].name'
```

```sh
gh api repos/openbunny/fiona.sm/actions/organization-secrets --jq '.secrets[].name'
```

```sh
gh api repos/openbunny/fiona.sm/actions/permissions
```

```sh
gh api repos/openbunny/fiona.sm --jq '{visibility, allow_squash_merge, allow_merge_commit, allow_rebase_merge, allow_auto_merge}'
```

```sh
gh api repos/openbunny/fiona.sm/commits/main/check-runs --jq '.check_runs[].name'
```

```sh
gh api repos/openbunny/fiona.sm/collaborators --jq '.[] | [.login, .role_name]'
```

## Applied settings

The owner applied the first two rows on 8 December 2026 and read them back
with the commands above in the same session.

| Setting                  | Value                                                                                                                                                                                                                                           |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ruleset `main writers`   | Id 29058398, the only ruleset on the repository: target `~DEFAULT_BRANCH`, enforcement `active`, one `update` rule, bypass `RepositoryRole` 5 (admin) `always`; the payload is setting 1 of [trust root](#trust-root)                           |
| `production` environment | `deployment_branch_policy` with `custom_branch_policies: true` and `protected_branches: false`; one branch policy, `main` (id 69483580); no required reviewer and no wait timer. `can_admins_bypass` read back `true`, kept by decision         |
| Blacksmith               | The Blacksmith GitHub App is installed on the `openbunny` organization with access to this repository, which every CI job needs ([deployment](../deployment.md#github-ci-deploys-production)); Blacksmith's branch-protected caches are enabled |
| Resume publication       | The owner builds, signs and commits the CV; the resume repository's publisher cannot sign `public/cv.pdf.asc` and lands no CV ([CV PDF publication](../deployment.md#cv-pdf-publication))                                                       |
| Renovate                 | Opens one pull request per update and merges nothing (`renovate.json`); the owner lands each update as a signed commit                                                                                                                          |

## Decisions

| Setting                                                 | Decision                                                                           | State                                                            |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `main` ruleset (required checks, signatures)            | Adopted 6 December 2026                                                            | Superseded 9 December 2026 by `main writers` and `signature`     |
| Administrator bypass on `production` and `main writers` | Kept by the owner's decision of 9 December 2026                                    | In force                                                         |
| Restrict updates to `main` to the owner                 | Setting 1 of [trust root](#trust-root), adopted 7 December 2026                    | Applied 8 December 2026                                          |
| `production` branch policy limited to `main`            | Adopted 6 December 2026                                                            | Applied 8 December 2026                                          |
| Required reviewer on `production`                       | None; `reviewers` stays `null`                                                     | As decided                                                       |
| Merge settings and Actions policy                       | Deferred                                                                           | Not applied                                                      |
| `dco` as a required check                               | Not required                                                                       | As decided                                                       |
| Owner-signed head before `deploy`                       | Adopted                                                                            | Enforced by `signature` in `ci.yml`                              |
| Renovate automerge                                      | Off                                                                                | `renovate.json`                                                  |
| Resume workflow                                         | Opens a pull request under a non-personal commit identity, adopted 7 December 2026 | Superseded 9 December 2026: the owner publishes and signs the CV |
| `public/cv.pdf` exemption in `signature`                | Removed 9 December 2026                                                            | `signature` refuses every unsigned commit that changes a file    |
| Nix Actions cache in `release` and `verify`             | Kept, fallback included, 7 December 2026 ([deployment](../deployment.md))          | In force                                                         |
| Personal address in existing commit metadata            | History not rewritten                                                              | As decided                                                       |

## Commit evidence

Read with `git cat-file` on 6 December 2026:

- The owner's commit `e135652` carries a version 4 OpenPGP signature,
  public-key algorithm 22 (EdDSA), digest SHA-512, issuer fingerprint
  `F39854405552A54D3503D0F65E86E684E851380C` (`gpg --list-packets` in the
  runner's disposable home). That key is not the site key
  `4820FA938BA2573DE08E4FAD45B4B5460D72A034` in `public/fiona.asc`.
- Renovate's squash merge `90efeda` on `main` and its branch commit
  `3d40fff` on `renovate/knip-6.x` have committer `GitHub` and an OpenPGP
  signature with the same issuer key ID; GitHub created both
  (`platformCommit` and the since-removed `automergeStrategy: "squash"` in
  `renovate.json`). Whether GitHub marked them Verified was not read.
- The resume workflow pushed unsigned commits straight to `main` as `fiona`,
  with the resume tooling's own mail address; `bac687e` and `a551e81` are the
  last. Of its 16 commits, the 10 from 22 November 2026 changed
  `.github/workflows/cv-production-smoke.yml`, `signature.txt`,
  `lib/publish/email-signature.ts` and its test rather than `public/cv.pdf`
  (`git log --name-only`). Whatever pushed them could write workflow files,
  which a `GITHUB_TOKEN` cannot. The credential's type and scope were not
  read.

## Check names

Each job creates its own check run. The table assumes the check run carries
the job's `name`; the `check-runs` read-only command confirms it.

| Check       | Workflow              | Runs on pull requests        |
| ----------- | --------------------- | ---------------------------- |
| `signature` | `ci.yml`              | never (push to `main` only)  |
| `check`     | `ci.yml`              | always                       |
| `e2e`       | `ci.yml`              | always                       |
| `policy`    | `workflow-policy.yml` | only when its `paths` match  |
| `dco`       | `dco.yml` (reusable)  | always; skipped for Renovate |
| `release`   | `ci.yml`              | never (push to `main` only)  |
| `admit`     | `ci.yml`              | never (push to `main` only)  |
| `deploy`    | `ci.yml`              | never (push to `main` only)  |
| `verify`    | `ci.yml`              | never (push to `main` only)  |

## Merge paths

**Owner.** The owner pushes the single signed commit to a branch and opens a
pull request, which runs `check` and `e2e` on that commit. After both pass,
the owner pushes the same commit to `main` as a fast-forward
(`git push origin <commit>:main`). `main`'s head is then the owner's signed
commit, and the push to `main` runs the release. A merge in the interface
replaces the owner's signature: a squash merge creates a commit GitHub signs,
and a rebase merge adds commits "without commit signature verification"
([about commit signature verification](https://docs.github.com/en/authentication/managing-commit-signature-verification/about-commit-signature-verification)),
so `signature` refuses the resulting head.

**Renovate and resume publication.** Both open pull requests, and under
`main writers` neither can update `main`. The owner lands each Renovate
update by the owner path above, as one commit the owner signs. A CV from the
resume repository's publisher cannot land: it carries no
`public/cv.pdf.asc` by the owner's key, so `verify-asc` refuses it
([CV PDF publication](../deployment.md#cv-pdf-publication)).

## Merge settings

Deferred. `PATCH /repos/openbunny/fiona.sm`:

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
signatures, and a merge commit would make `main`'s history non-linear. Every
interface merge yields a head `signature` refuses, so the owner path in
[merge paths](#merge-paths) remains the release path. Auto-merge stays off:
nothing reaches `main` without the owner.

## Production environment

Applied
([environments REST](https://docs.github.com/en/rest/deployments/environments),
[branch policies REST](https://docs.github.com/en/rest/deployments/branch-policies)):

`PUT /repos/openbunny/fiona.sm/environments/production`

```json
{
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

**Allow administrators to bypass configured protection rules** is a setting
on the environment's settings page with no REST field
([managing environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments));
on 8 December the environment reported `can_admins_bypass: true`, which the
owner keeps ([decisions](#decisions)). "Protected branches
only" is not used: the documentation ties it to branch protection rules and
does not say whether a ruleset counts.

A required reviewer would make every deploy wait for the owner's approval in
the Actions interface, after `release` has built the export the approval
releases. A solo owner can approve only with `"prevent_self_review": false`
and a `reviewers` entry of type `User` naming the owner's numeric user id. A
wait timer adds a delay and no decision, so it stays 0.

Environment secrets reach only jobs that reference the environment
(same page). The read-only checks confirm that `CLOUDFLARE_API_TOKEN` exists
as a `production` environment secret and not as a repository or organization
secret; a repository secret of that name would reach every job, including
pull-request jobs from branches in this repository.

## Actions policy

Deferred ([Actions permissions REST](https://docs.github.com/en/rest/actions/permissions)).

`PUT /repos/openbunny/fiona.sm/actions/permissions/workflow`

```json
{
  "default_workflow_permissions": "read",
  "can_approve_pull_request_reviews": false
}
```

Every workflow already declares `permissions: {}` and grants per job, so this
changes only a workflow added without that declaration.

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

## Commit signatures

GitHub's `required_signatures` rule is not applied. It accepts any signature
GitHub verifies: the owner's key, GitHub's own key on squash merges and API
commits, or any other key registered to a GitHub account. It cannot require
the owner's key, so it does not establish that the owner wrote or approved
`main`. GitHub stores a
verification record when a signed commit is pushed and does not re-verify it
after a key is revoked or expires (about commit signature verification). A
Verified badge is that platform record, not a check against this project's
trust policy; the canary, the post manifest and the post-quantum policy
remain the site's artifact signatures, verified by `build:cloudflare`.

GitHub lists EdDSA among its supported GPG key algorithms
([checking for existing GPG keys](https://docs.github.com/en/authentication/managing-commit-signature-verification/checking-for-existing-gpg-keys)),
which covers the owner's observed signature. GitHub's documentation does not
mention OpenPGP version 6 keys or post-quantum algorithms. The owner's
signature is required by CI's `signature` job instead, which
[deployment](../deployment.md#github-ci-deploys-production) describes.

## Trust root

The `signature` job is read from the tree of the commit it gates, so an
unsigned commit that edits it disables it for every later head
([deployment](../deployment.md#github-ci-deploys-production)). Settings 1
and 3 each make a deploy depend on the owner; setting 2 narrows what other
writers can change. Setting 1 is applied as `main writers`; settings 2 and 3
are not.

1. Restrict updates to `main` to the owner. A ruleset with the `update` rule
   and the owner's role as the only bypass actor refuses every other push
   and merge to `main`, Renovate's and the resume publisher's included.
   `RepositoryRole` 5 is the repository's admin role; the collaborators
   check confirms that only the owner holds it.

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
   [production environment](#production-environment). Every deploy then
   waits for the owner in the Actions interface. This reverses the owner's
   choice of no reviewer.

## Open owner action

Find the credential that pushed `bac687e` and `a551e81`
([commit evidence](#commit-evidence)) among the resume repository's Actions
secrets, this repository's deploy keys and GitHub Apps, and the owner
account's personal access tokens, then revoke it. If the publisher still
opens its pull requests with it, replace it first with a credential limited
to this repository's contents and pull requests, without the workflows
permission.

## Unresolved

- Whether `actions: write`, which `e2e` holds on pull requests so that
  pushes to `main` can save the Nix cache, is required by
  `nix-community/cache-nix-action` when it only restores. A pull-request job
  from a branch in this repository could use that permission to cancel, rerun
  or dispatch workflows and delete caches. A cache saved by a pull-request run
  belongs to its merge ref and "cannot be restored by the base branch"
  ([dependency caching](https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching)).
  `release` and `verify` restore `main`'s entries, which the owner accepted
  ([deployment](../deployment.md)).
- Whether push rulesets and the `file_path_restriction` rule are available
  for this repository's plan and visibility.
- Where `signature`'s walk stops. It ends at the first owner-signed ancestor,
  so an unsigned commit that changes a file fails one deploy and ships
  with the owner's next push. Anchoring the walk at the commit production
  last served would refuse it on every push; that needs a record of the
  deployed commit kept outside the gated tree and a signed way for the owner
  to accept a reviewed commit.
