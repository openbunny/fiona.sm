# Deployment

[Cloudflare Workers static assets](https://developers.cloudflare.com/workers/static-assets/)
serves the Next.js static export from `out/`. A push of an owner-signed commit
to `main` is the release: CI builds the export once, verifies the canary before
rendering it and the signed post manifest against the exported articles after,
tests those bytes and uploads them. An invalid or stale signature stops
deployment. This document is for the owner and for reviewers of the build and
deploy path; [Cloudflare](cloudflare.md) owns the zone and
[GitHub settings](security/GITHUB_SETTINGS.md) the repository settings outside
the tree.

## Usage

### Local commands

In the project shell, after the setup in the
[README's developer instructions](../README.md#developer-instructions), build
the deployable export:

```sh
just build-cloudflare
```

Serve it through local Wrangler:

```sh
bun run start
```

`just test-e2e` builds and tests that server, which Playwright starts on
`127.0.0.1`. Its Chromium ignores system proxies and fails every host lookup
except `127.0.0.1` (`playwright.config.ts`), so a page under test cannot reach
the analytics host its CSP allows or any other external service;
`e2e/network-isolation.spec.ts` checks this. `flake.nix` pins one browser, the
Chromium headless shell revision 1259 `playwright.config.ts` names, so the two
Playwright projects both run Chromium; no Firefox or WebKit build is installed,
and a project for one would fail to launch.

### Deploying without CI

`bun run deploy` (`just deploy-cloudflare`) builds and uploads from a local
checkout with the owner's Wrangler login. It is an emergency fallback for when
CI cannot deploy, not a release step: it runs the `build:cloudflare` gates but
not `just check-merge`, the end-to-end suite or the head check, and the next CI
deploy republishes `main` over it. Use it only from a clean checkout of `main`'s
head after `just check-merge` and `just test-e2e` pass there.

## Concepts

### GitHub CI deploys production

Pushing to `main` is the release. On such a push `.github/workflows/ci.yml`
starts `signature` and `check` (`just check-ci`: source checks, OSV and the
secrets-history scan, run side by side) together, `release` once `signature`
passes, and `e2e` once `release` succeeds. `e2e` builds the Rust and GnuPG test
suites, refuses `release`'s tarball unless its SHA-256 equals `release`'s
`digest` (`.github/scripts/unpack-export.sh`), unpacks it into `out/`, and runs
the post-quantum fixtures beside the full Playwright suite, including the 320 px
mobile-layout check, on those bytes. A push whose `release` fails or is skipped
skips `e2e`, so `admit` and `deploy` do not run. On a pull request, merge group
or manual dispatch, `signature` and `release` do not run, and `e2e` builds the
signed export itself with `bun run build:cloudflare`.

`signature` checks out the full history and runs
`.github/scripts/assert-owner-signed-head.sh` with the runner image's Git and
GnuPG, before any third-party action and any tool the commit builds. The script
refuses a head that the owner's commit-signing subkey
`F39854405552A54D3503D0F65E86E684E851380C` did not sign, verified in a
disposable GnuPG home against the public certificate committed at
`.github/owner-commit-signing-key.asc`; a missing certificate or a shallow clone
fails it. It then follows `main`'s first parents back to the previous commit
that subkey signed and refuses every commit in between that changes a file.
Renovate merges nothing (`renovate.json`). A merge GitHub signed, such as a
squash in the interface, therefore fails the deploy of the owner's next signed
commit and is named in that job's log; it deploys only with a later owner-signed
commit, pushed after that failure. `just test-pqc-fixtures` runs the script
against disposable keys and repositories (`scripts/test-owner-signed-head.sh`).

`ci.yml`, the script, the certificate and the fingerprint are read from the tree
of the commit the check gates. An unsigned commit that leaves those files alone
is therefore delayed, not kept out: it ships with the owner's second signed
push, as above. An unsigned commit that edits the script, the certificate,
`ci.yml` or `flake.nix` disables the check for every later head, and the owner's
next signed commit runs the edited check and deploys. Only GitHub settings
outside the repository keep such a commit off `main`: the `main writers` ruleset
lets only the repository admin, the owner, update `main`
([trust root](security/GITHUB_SETTINGS.md#trust-root)), so another writer's
commit reaches `main` only when the owner pushes it.

`release` runs `bun run build:cloudflare`, whose canary, manifest and
post-quantum gates must pass, and the build-output tests
(`vitest run --project build-output`) on that export. It packs `out/` into a
tarball with sorted names, modification time 0 and numeric owner 0, uploads it
as the artifact `export-<run attempt>` with one-day retention, and publishes the
tarball's SHA-256 as its job output `digest`. `admit` runs after `check`, `e2e`
and `release`, so **Re-run failed jobs** after a failed `release` also reruns
`admit` and a run never ends green with nothing deployed. `deploy` needs all
five jobs. It first repeats `signature`'s check with the image's Git and GnuPG,
before its first third-party action and before the step that receives
`CLOUDFLARE_API_TOKEN`. It then downloads the artifact, refuses it unless its
SHA-256 equals `release`'s `digest` (`.github/scripts/unpack-export.sh`),
unpacks it into `out/`, checks `main`'s head again and runs `wrangler deploy`
with `CLOUDFLARE_API_TOKEN` in that step alone. Only the job that writes an
output can set it, so no other job in the run can substitute the export; a job
that takes the artifact name first makes `release`'s upload fail. `verify` runs
after `deploy`, unpacks the same artifact under the same digest check and
compares the published signed release, CV and CV signature with it. The release
check compares decoded bytes under both raw and Markdown Accept headers,
including the policy chain, certificates, wrappers and sidecars. It requires the
complete verifier to authenticate that epoch and digest with current statements.
A challenge or verification failure stops the check. Missing or different bytes
receive up to four complete attempts within the six-minute job-step limit. CI
retains no durable verifier history. Last,
`scripts/verify-production-headers.ts` requests `/`, `/cv.pdf`, `/cv.pdf.asc`,
`/resume`, `/feed.xml`, `/llms.txt` and a missing path from production and fails
on any response header that `out/_headers` does not name and that is not an HTTP
or Cloudflare transport header (`lib/site/production-headers.ts`). A name counts
as declared when any route sets or detaches it, so the step finds headers the
repository never declares, not a declared header on the wrong route. A request
Cloudflare challenges is skipped with a warning, and a run in which every
request is challenged fails. Cloudflare's Network Error Logging (`NEL`,
`Report-To`) and Speed Brain (`Speculation-Rules`) add headers the route policy
does not declare, so both stay off for the zone
([Cloudflare zone settings](cloudflare.md#zone-settings)). `deploy` runs in the
`production` GitHub environment, whose `CLOUDFLARE_API_TOKEN` secret is a
[Cloudflare API token](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/)
limited to **Account, Workers Scripts, Edit** on this account and **Zone,
Workers Routes, Edit** on `fiona.sm`; `account_id` is in `wrangler.jsonc`.
Cloudflare Workers Builds is disconnected: it deployed every push without
waiting for CI, and its image cannot run the post-quantum gate.

Every job runs on an ephemeral [Blacksmith](https://docs.blacksmith.sh/) Ubuntu
VM whose `blacksmith-<N>vcpu-ubuntu-<release>` label the workflow names: 2 vCPUs
for `signature`, `admit`, `deploy`, `verify`, the renewal reminder and the
remote link check, 4 for workflow policy and Renovate, 8 for `check` and `e2e`,
and 16 for `release`, which compiles on a cache miss. The owner accepted that
Blacksmith receives the source, the logs, the caches and the runtime of
`deploy`, which holds the Cloudflare token. These jobs start only while the
Blacksmith GitHub App is installed on the `openbunny` organization with access
to this repository
([GitHub settings](security/GITHUB_SETTINGS.md#applied-settings)). `dco` calls
openbunny/.github's reusable DCO workflow at v0.4.0, which runs on its default
`blacksmith-2vcpu-ubuntu-2604`. `.github/actionlint.yaml` lists the Blacksmith
labels for actionlint, and `just run-actions-events` maps each of them to an act
image.

Each job that needs Nix installs it with `cachix/install-nix-action` and
substitutes from `cache.nixos.org`. The `check` job builds `quality-runner`:
Bun, Node, `just` and the source-check tools, without GnuPG, the post-quantum
verifiers or Chromium. It restores no cache: substituting the closure took 8
seconds where restoring an Actions cache of it took 103. The `e2e` job restores
`browser-runner`, `release-runner` and the flake checks `pqc-interop` and
`gnupg` from one Actions cache entry keyed by the runner architecture and the
hash of every file those derivations read (`flake.nix`, `flake.lock`,
`package.json`, `scripts/project-environment.sh`, `tools/pqc-openpgp/`). On a
miss it restores `main`'s newest entry and builds only what changed, all four in
one `nix build` so the compiles overlap. A push to `main` that missed the exact
key saves the result. The save runs `nix store gc --max 0`, which deletes every
store path that is not a root and keeps the closures reachable from the
out-links. Pull requests restore `main`'s entries and do not write a cache.
`release` and `verify` restore the same entry, with the same fallback, before
building `release-runner`, which carries the `rsopv` and `sqop` that
`verify-release` runs. Building a check runs its test suite: `pqc-interop` the
Rust RFC 9980 interop suite, `gnupg` the upstream suite of the GnuPG release
`flake.nix` pins. A change to either derivation therefore runs its suite again,
and an unchanged one reuses the cached result. The runners carry the same two
packages built without their tests. A change to the development-shell inputs
also runs `fiona-run --preflight` in the agent shell. A failure of the
post-quantum fixtures or of Playwright fails `e2e`'s step; the fixtures use only
temporary directories and GnuPG homes, so they run beside Playwright. `check`,
`e2e`, `release` and `deploy` check out the full history: `scan-secrets` reads
every branch, remote branch and tag, the CV build stamps the last commit that
changed `cv/`, and the signature check follows `main`'s first parents; a shallow
clone provides none of these.

Next.js names each build randomly, so `check`'s build carries other inline
scripts and CSP hashes than the export `release` uploads. `release`'s
build-output tests therefore check the CSP meta hashes, image references, export
privacy and route inventory of the bytes it uploads, and on a push `e2e` tests
those same bytes and `verify` compares production with them. The `admit` job
uses the Ubuntu image's Bash, Git and coreutils, and `signature` also its GnuPG;
neither installs Nix. `deploy` builds `deploy-runner` (Bun, Node, Git, GNU tar
and coreutils) from `cache.nixos.org` alone. A restored store carries no
signatures, and Nix trusts every path registered in it, so a poisoned GnuPG, Bun
or verifier in that entry would pass every release gate except `signature`,
which uses the image's GnuPG. Code running in any job on `main`, including a
check job on an unsigned head, can read the runner's cache token and write an
entry under the next predictable key
([cache poisoning in GitHub Actions](https://adnanthekhan.com/2024/05/06/the-monsters-in-your-build-cache-github-actions-cache-poisoning/)).
A poisoned path also outlives an input change: `nix build` keeps every restored
path whose derivation did not change, and the next save copies it under the new
key. The owner accepted this exposure for `release` and `verify` on 7 December
2026 (F2 in the
[site security review](security/SITE_SECURITY_REVIEW.md#2026-12-06-review)). The
daily renewal check runs the pinned `bun` package after installing the locked
packages, because `lib/pqc/anchor.ts` parses the pinned policy with zod.
Workflow policy uses `policy-runner`, the weekly link check `quality-runner` and
Renovate `renovate-runner`.

The canary bounds when a release is possible. `verify-asc` (`ascFailures` in
`lib/canary/asc-gate.ts`), which `build:cloudflare` and so every deploy
including `bun run deploy` runs before `next build`, and
`lib/canary/canary.test.ts`, part of `check`, admit a release only while at
least 8 days (UTC dates) remain before the canary's renew-by date
(`RENEWAL_WARNING_LEAD_DAYS` in `lib/canary/renewal-reminder.ts` is 7, the last
refused count). The daily `canary renewal reminder` workflow starts failing on
the same day, so releases close and the reminder fails together; the reminder
does not run the release checks. It also fails from 60 days before the pinned
post-quantum policy expires, because every deploy fails once that policy has
expired. Renew before that day: with the 30-day renewal, within 22 days of
signing, which keeps releases open on 23 of every 30 days. Renewal is
`bun run canary renew`, then `just resign-pqc` while the post-quantum policy is
active ([PQC_CEREMONY.md](security/PQC_CEREMONY.md)); the renewal prints these
next steps itself.

A rerun keeps its original commit
([GitHub](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/re-run-workflows-and-jobs)),
so a successful run does not show that its commit is still current. The `admit`
job, before the run joins the `deploy-production` concurrency group, and the
`deploy` job, before the upload, each read `refs/heads/main` with
`git ls-remote`, authenticated by the job's read-only token
(`.github/scripts/assert-main-head.sh`), and fail unless the answer is exactly
one line naming the run's commit and `refs/heads/main`; an empty, malformed or
failed lookup also fails. `deploy` runs only when `admit` passed in the same run
attempt, so rerunning `deploy` alone cannot reuse an older admission. A rerun of
an older run therefore cannot upload its canary, policy or CV: the check before
the upload refuses it. Scheduling remains: the group keeps only one pending job,
so a run admitted before `main` moves can still take the pending place of a
newer push's deploy and then fail its final check; rerun the newer push's whole
workflow in that case (**Re-run all jobs**), since `deploy` only accepts an
admission from its own attempt. Each push to `main` runs in a concurrency group
of its own commit, so neither a newer push, a rerun nor a manual dispatch
cancels a run that is publishing; pull requests, merge groups and manual
dispatches still cancel their own superseded runs. A push superseded before its
upload ends with a failed `admit` or `deploy` job; the newer push is expected to
publish when its own jobs get a turn, unless an older run took its pending place
as described above. Rolling production back is an owner decision: revert on
`main` and push.

Rulesets on `main` and the protection of the `production` environment are GitHub
settings outside this repository;
[GITHUB_SETTINGS.md](security/GITHUB_SETTINGS.md) records the applied and
deferred settings, the open questions and the
[decisions](security/GITHUB_SETTINGS.md#decisions), including administrator
bypass on both.

### Response headers and missing paths

`bun run build:cloudflare` writes `out/_headers` with
`scripts/build-cloudflare-headers.ts`, which renders `cloudflareHeaders`
(`lib/site/cloudflare-headers.ts`) from the route policy in
`lib/site/route-headers.ts` and the global headers in
`lib/site/security-headers.ts`; `_redirects` reaches `out/` from `public/`. Each
route is one pattern rule in Cloudflare's syntax (`:name` placeholders, at most
one `*`), so the rule count does not grow with posts, images or revisions, and
the generator throws when the file would exceed Cloudflare's 100 rules or a line
its 2000 characters. Workers Static Assets applies `_headers` rules in the byte
order of their paths, so `/` precedes every splat rule and cannot detach a
default a splat sets (`orderHeaderRulesForAssetWorker` in wrangler's
`wrangler-dist/cli.js`). The defaults therefore live in `/*/` and `/*:rest`,
which match every path except `/`, and the `/` rule carries the full set itself.

Cloudflare applies `_headers` by request path even to a 404, so a pattern such
as `/img/:name` would cache a missing file as immutable. No request for a
missing path therefore reaches the assets' rules: `wrangler.jsonc` sets
`not_found_handling: "none"` and a `main` script, `worker/index.ts`, which
Cloudflare invokes only when no asset matches. The Worker serves the exported
404 page with status 404, `text/html; charset=utf-8` and
`public, max-age=0, must-revalidate`, and Cloudflare applies no `_headers` rule
to a Worker's response. Requests for real files never invoke the Worker, so they
incur no Worker charge or limit. A missing signed archive or `/canary/:date.asc`
is therefore never cached, with no positive `s-maxage` or
`stale-while-revalidate`.

The end-to-end suite asserts these headers against local Wrangler, and `verify`
checks production's after each deploy ([above](#github-ci-deploys-production)).

### Watching production between deploys

Nothing polls the site between deploys, by choice: an external uptime or
certificate-expiry service would receive every request the site's logs then
hold, and the zone policy blocks no crawler and injects no script (AGENTS.md
§5), so the repository does not add a third party that reads production. Two
scheduled workflows and one manual check bound the gap instead. The daily
`canary renewal reminder` workflow fails from 7 days before `canary.renewBy` and
from 60 days before the pinned post-quantum policy expires, before either date
closes a release. The weekly `links remote` workflow
(`bun run check:links:remote`, under `lychee.toml`) resolves every external URL
the repository cites, so a dead source reaches the owner without a reader
finding it first. Vendor hosts fail independently of this repository, so the
check runs on a schedule rather than in the push gates. A change in a Cloudflare
setting, a certificate or a deployed route between deploys shows only in the
site's own answers, so the owner reads them: `/canary/status.json` for the
statement the site currently serves, compared with
`lib/canary/canary-state.json`, `/canary` and `/cv` for a rendered page, and
`/cv.pdf` for the served PDF.

```sh
curl -fsS https://fiona.sm/canary/status.json
```

A status file that disagrees with the repository, or a page that does not
render, means production is serving something the repository did not publish;
the recovery is a revert on `main` and a push
([rolling back](#github-ci-deploys-production)).

### The per-page CSP meta

`scripts/inject-csp-meta.ts` runs `withCspMeta` (`lib/site/csp-meta.ts`) on
every exported page in `bun run build`. It inserts a
`<meta http-equiv="Content-Security-Policy">` directly after the page's
`<meta charset="utf-8">` and refuses a page in which a script, style or link
element precedes that element. The meta carries only `script-src`, taken from
`cspDirectives` (`lib/site/security-headers.ts`) with the SHA-256 of each
executable inline script added (`lib/site/inline-script-hashes.ts`). JSON-LD
(`components/json-ld.tsx`, `type="application/ld+json"`) is a data block that
never executes, so it gets no hash. In the meta, `'unsafe-inline'` stays only as
the CSP1 fallback, which a browser ignores once a hash is present; a page with
no inline script carries neither. The header CSP keeps `'unsafe-inline'` and
every other directive, including those a meta element cannot carry
(`frame-ancestors`); development also allows `'unsafe-eval'`. Keeping the hashes
out of `_headers` keeps them clear of Cloudflare's line and rule limits however
many inline scripts a page or a Next release emits.

`tests/unit/csp-meta.build-output.test.ts` also fails a page whose
`<meta charset>` lies past the first 1024 bytes, beyond which a browser stops
looking for it, or that `lib/site/route-headers.ts` does not serve as
`text/html; charset=utf-8`; the 404 Worker sets the same type.
[AGENTS.md §5](../AGENTS.md#5-the-csp-has-one-external-script-exception) states
the policy this mechanism enforces.

### Domain and analytics

[Cloudflare Web Analytics](https://developers.cloudflare.com/web-analytics/get-started/)
injects its beacon at the edge; the export contains no analytics script tag. The
production CSP permits only Cloudflare's beacon path,
`https://static.cloudflareinsights.com/beacon.min.js/`, under which the injected
script's versioned URL lies; beacon reports use the same-origin `/cdn-cgi/rum`
endpoint. Local Wrangler does not inject it, so the script, its integrity
attribute and the reporting request exist only on the public site.

The canonical address is `https://fiona.sm`; `www.fiona.sm` redirects to it. The
Worker custom domain is declared in `wrangler.jsonc`, which keeps `workers_dev`
and `preview_urls` disabled. The page footer shows the checked-out commit, or
`COMMIT_SHA` when set, linked to that commit on GitHub (`commitUrl` in
`lib/site/commit-hash.ts`).

### CV PDF publication

The public site contains only the CV that `bun run build:cv` compiles from `cv/`
into `public/cv.pdf` and its detached signature `public/cv.pdf.asc`
([AGENTS.md §13](../AGENTS.md#13-the-cv) owns the build and its stamp); nothing
else from the private resume repository, and no other person's resume, is copied
here. Git tracks only the signature.

Only the owner publishes a CV. `verify-asc` refuses a deploy whose
`public/cv.pdf.asc` does not sign the exact bytes the build compiled
([AGENTS.md §4](../AGENTS.md#4-the-canary-must-verify-or-the-build-must-fail)),
so a commit that changes `cv/` needs a new signature before it deploys.
`signature` refuses every unsigned commit that changes a file. The resume
repository's publisher was retired on 9 December 2026
([GitHub settings](security/GITHUB_SETTINGS.md#applied-settings)).

1. Commit the change to `cv/`. Build the PDF and review the file, size, SHA-512
   and stamp commit that `cv sign` would sign. The dry run does not read the
   card, and it refuses a `cv/` with uncommitted changes, as signing does.

   ```bash
   bun run cv sign --dry-run
   ```

2. **Owner only.** In the
   [isolated owner shell](security/NIX_DEVELOPMENT_ENVIRONMENT.md), build and
   sign the PDF with the OpenPGP card. The command refuses a card whose key
   differs from the classical identity and signer the pinned post-quantum policy
   selects, asks for the user PIN and a YubiKey touch, signs with SHA-512,
   verifies the signature against `public/fiona.asc` and writes
   `public/cv.pdf.asc` atomically in canonical armor. Pass `--signing-subkey`
   when the policy profiles the classical identity.

   ```bash
   bun run cv sign
   ```

3. Check the signature as the deploy build does, then commit
   `public/cv.pdf.asc`.

   ```bash
   bun run verify-asc
   ```

`tests/unit/cv-publication.build-output.test.ts`, run by `check`, fails while
`out/cv.pdf.asc` does not pass the same check, and refuses through
`lib/publish/pdf-active-content.ts` an exported PDF with JavaScript, an open or
additional action, a launch action, an embedded file, encryption, or a stream
filter or `DecodeParms` it does not decode. A CV that adds a predicted image or
a cross-reference stream therefore fails, naming the filter. `verify` compares
the live PDF and signature with the export `release` packed. Readers verify with
`gpg --verify cv.pdf.asc cv.pdf`, as the `/cv` page shows. The post-quantum
policy names no CV artifact, so the CV carries only the classical signature.

Cloudflare's static asset redirects route `/resume` and `/CV` to `/cv` with 308.
`/cv` is a statically rendered HTML page that renders the CV from `cv/cv.json`
and links the PDF from its header and its PDF version section; both links
download `/cv.pdf` as `fiona-cv.pdf`. The page embeds no PDF renderer and runs
no worker: it carries the site-wide `worker-src 'none'`. `/cv.pdf` itself is
served with `Content-Disposition: inline` and the revalidating cache policy
(`lib/site/route-headers.ts`).
