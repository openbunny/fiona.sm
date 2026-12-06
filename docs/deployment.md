# Deployment

[Cloudflare Workers static assets](https://developers.cloudflare.com/workers/static-assets/) serves the Next.js static export from `out/`. The build verifies the canary before rendering and the signed post manifest against exported articles after rendering. An invalid or stale signature stops deployment.

## Local commands

```sh
nix develop .#agent -c fiona-run
bun install --frozen-lockfile --ignore-scripts
just cloudflare-build
bun run start
```

CI installs from `bun.lock` with `--frozen-lockfile --ignore-scripts`. The project flake supplies Chromium for Playwright.

`bun run start` serves the export through local Wrangler. `just bun-e2e` builds and tests that server, which Playwright starts on `127.0.0.1`. Its Chromium ignores system proxies and fails every host lookup except `127.0.0.1` (`playwright.config.ts`), so a page under test cannot reach the analytics host its CSP allows or any other external service; `e2e/network-isolation.spec.ts` checks this. The owner checklist is [cloudflare-todo.md](cloudflare-todo.md).

## GitHub CI deploys production

Pushing to `main` is the release. The `deploy` job in `.github/workflows/ci.yml` publishes a push to `main` after `check` (`just ci-quality`: source checks, OSV and the secrets-history scan), `e2e` (the signed export, post-quantum fixtures and full Playwright suite including the 320 px mobile-layout check) and `admit` pass, and after its own `build:cloudflare` passes the canary, manifest and post-quantum gates. The Nix runner supplies all three PQ tools. The e2e job runs the TypeScript real-crypto activation fixtures. The deployment job first refuses a commit that the owner's commit-signing subkey `F39854405552A54D3503D0F65E86E684E851380C` did not sign (`.github/scripts/assert-owner-signed-head.sh`, reading the public certificate committed at `.github/owner-commit-signing-key.asc` in a disposable GnuPG home); a merge GitHub signed, such as a Renovate squash, therefore waits for the owner's next signed commit, and a missing certificate fails the job. `just pqc-fixtures` exercises the check against disposable keys. It then runs `bun run build:cloudflare` with no token, then the build-output tests (`vitest run --project build-output`) on that export, then `wrangler deploy` with `CLOUDFLARE_API_TOKEN` in that step alone, then checks the published signed release and CV. The release check compares decoded bytes under both raw and Markdown Accept headers, including the policy chain, certificates, wrappers and sidecars. It requires the complete verifier to authenticate that epoch and digest with current statements. A challenge or verification failure stops the check. Missing or different bytes receive up to four complete attempts within the six-minute job-step limit. CI retains no durable verifier history. It runs in the `production` GitHub environment, whose `CLOUDFLARE_API_TOKEN` secret is a [Cloudflare API token](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/) limited to **Account, Workers Scripts, Edit** on this account and **Zone, Workers Routes, Edit** on `fiona.sm`; `account_id` is in `wrangler.jsonc`. Cloudflare Workers Builds is disconnected: it deployed every push without waiting for CI, and its image cannot run the post-quantum gate.

The `check` job uses `quality-runner`: Bun, Node, `just` and the source-check tools, without GnuPG, the post-quantum verifiers or Chromium. It restores that runner by its Nix derivation and the runner architecture. A push to `main` that misses the cache builds the closure, roots it and saves it. The save runs `nix store gc --max 0`, which deletes every store path that is not a root and keeps the closure reachable from the runner. Pull requests restore the `main` cache and do not write a cache. The `e2e` job does the same for `browser-runner` and `release-runner`. A change that does not affect those derivations reuses the cache. A change to the development-shell inputs also runs `fiona-run --preflight` in the agent shell. `e2e` then runs the post-quantum fixtures, builds the signed export once and runs Playwright, which includes the 320 px layout check.

Next.js names each build randomly, so the export `deploy` uploads carries other inline scripts and CSP hashes than the one `e2e` tested; its build-output tests check the CSP meta hashes, image references, export privacy and route inventory of the bytes it uploads. The `admit` job uses the Ubuntu runner's Bash, Git and coreutils and does not install Nix. The `deploy` job builds `release-runner` without restoring a cache, so the published export is not taken from the Actions cache. The daily renewal check runs the pinned `bun` package. Workflow policy uses `policy-runner`. Renovate uses `renovate-runner`.

The canary bounds when a release is possible. `scripts/verify-asc.ts`, the first step of `build:cloudflare` and so of every deploy including `bun run deploy`, and `lib/canary/canary.test.ts`, part of `check`, admit a release only while at least 8 days (UTC dates) remain before the canary's renew-by date (`RENEWAL_WARNING_LEAD_DAYS` in `lib/canary/renewal-reminder.ts` is 7, the last refused count). The daily `canary renewal reminder` workflow starts failing on the same day, so releases close and the reminder fails together; the reminder does not run the release checks. It also fails from 60 days before the pinned post-quantum policy expires, because every deploy fails once that policy has expired. Renew before that day: with the 30-day renewal, within 22 days of signing, which keeps releases open on 23 of every 30 days. Renewal is `bun run canary renew`, then `just pqc-resign` while the post-quantum policy is active ([PQC_CEREMONY.md](security/PQC_CEREMONY.md)).

A rerun keeps its original commit ([GitHub](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/re-run-workflows-and-jobs)), so a successful run does not show that its commit is still current. The `admit` job, before the run joins the `deploy-production` concurrency group, and the `deploy` job, between the build and the upload, each read `refs/heads/main` with `git ls-remote`, authenticated by the job's read-only token (`.github/scripts/assert-main-head.sh`), and fail unless the answer is exactly one line naming the run's commit and `refs/heads/main`; an empty, malformed or failed lookup also fails. `deploy` runs only when `admit` passed in the same run attempt, so rerunning `deploy` alone cannot reuse an older admission. A rerun of an older run therefore cannot upload its canary, policy or CV: the check before the upload refuses it. Scheduling remains: the group keeps only one pending job, so a run admitted before `main` moves can still take the pending place of a newer push's deploy and then fail its final check; rerun the newer push's whole workflow in that case (**Re-run all jobs**), since `deploy` only accepts an admission from its own attempt. Each push to `main` runs in a concurrency group of its own commit, so neither a newer push, a rerun nor a manual dispatch cancels a run that is publishing; pull requests, merge groups and manual dispatches still cancel their own superseded runs. A push superseded before its upload ends with a failed `admit` or `deploy` job; the newer push is expected to publish when its own jobs get a turn, unless an older run took its pending place as described above. Rolling production back is an owner decision: revert on `main` and push.

Rulesets on `main` and the protection of the `production` environment are GitHub settings outside this repository. [GITHUB_PROTECTION_PROPOSAL.md](security/GITHUB_PROTECTION_PROPOSAL.md) holds the proposed configuration, not yet applied, and its unresolved points.

`bun run deploy` (`just cloudflare-deploy`) builds and uploads from a local checkout with the owner's Wrangler login. It is an emergency fallback for when CI cannot deploy, not a release step: it runs the `build:cloudflare` gates but not `just quality`, the end-to-end suite or the head check, and the next CI deploy republishes `main` over it. Use it only from a clean checkout of `main`'s head after `just quality` and `just bun-e2e` pass there.

The page footer shows the checked-out commit, or `COMMIT_SHA` when set. The build writes `_headers` from the route policy and copies `_redirects` from `public/`. The header generator enumerates published files for route-specific caching; its default rules keep missing signed archives revalidating. Workers Static Assets applies `_headers` rules in the byte order of their paths, so `/` precedes every splat rule and cannot detach a default a splat sets (`orderHeaderRulesForAssetWorker` in wrangler 4.171.0's `wrangler-dist/cli.js`). The defaults therefore live in `/*/` and `/*:rest`, which match every path except `/`, and the `/` rule carries the full set itself.

[Cloudflare Web Analytics](https://developers.cloudflare.com/web-analytics/get-started/) uses automatic edge injection after the site is registered. The export contains no analytics script tag. The production CSP permits only Cloudflare's beacon path, `https://static.cloudflareinsights.com/beacon.min.js/`, under which the injected script's versioned URL lies; beacon reports use the same-origin `/cdn-cgi/rum` endpoint. Local Wrangler does not inject it, so verify the script, its integrity attribute, and the reporting request on the public site after activation.

The canonical address is `https://fiona.sm`; `www.fiona.sm` redirects to it. The Worker custom domain is declared in `wrangler.jsonc`, and Cloudflare DNS holds the site and Proton mail records. The registrar's nameservers determine when Cloudflare becomes authoritative. Keep `workers_dev` and `preview_urls` disabled. The cutover steps and verification commands are in [cloudflare-todo.md](cloudflare-todo.md).

## CV PDF publication

The public site contains only the validated, compiled Fiona PDF at
`public/cv.pdf`. Its source files, build tools, private repository and any
other person's resume must never be copied here.

The private resume workflow takes Fiona’s PDF from its latest stable release,
checks it against the release checksum and updates `public/cv.pdf` when the
bytes change. The website CI deploys that commit after its gates pass and
compares the live PDF with the committed bytes. All access to the private
release stays in the resume repository.

Cloudflare's static asset redirects route `/resume` and `/CV` to `/cv`
with 308. `/cv` is a statically rendered HTML page with a self-hosted
PDF.js viewer that reads only `/cv.pdf`. The original PDF is retained at a
stable URL with inline content type and revalidation headers. Ctrl+S and
Command+S save the original PDF from the viewer; the save button does the
same. A pinned PDF.js worker is copied to `out/vendor` after the static
export. The viewer loads no cross-origin code or private content.
Keep the actual PDF out of any future source or build configuration changes.
