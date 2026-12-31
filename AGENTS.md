# AGENTS.md

Rules for anyone or anything changing this repository. Read this before touching
visitor-facing text, `app/globals.css`, or the canary pipeline.

Publishing a blog post: follow `docs/adding-a-post.md`. Drafting its LinkedIn
post: follow `docs/linkedin-posts.md`.

## Agent boundaries

The numbered sections state these rules; this list collects the ones that stop
an agent.

- Signing is the owner's: `bun run canary renew` (§4), `bun run manifest sign`
  and `bun run manifest sign-article` (§7), `bun run cv sign` (§13),
  `just resign-pqc` and every post-quantum key generation, signature and
  `bun run pqc ceremony finalize` (§11). An agent produces at most the
  `--dry-run` output of `canary renew`, `manifest sign`,
  `manifest sign-article`, or `cv sign`.
- Confirm with the owner before a tree-wide change of case (§1).
- Never weaken a gate to get to green (§6).
- An exception to the CSP is a reviewed security change to `cspDirectives`,
  never a workaround in a component (§5).
- CV content changes only on the owner's request, and only the owner signs the
  PDF the build compiles from it (§13).
- Take the strongest security option. A weaker one needs a recorded constraint,
  and a downgrade the owner's explicit decision (§14).

## 1. Capitalization and spelling

Visitor-facing text uses proper capitalization: sentence case for prose,
headings and labels, and each name, acronym and standard in its established form
(OpenPGP, SHA-256, ML-DSA-87+Ed448, GitHub). The owner reversed the earlier
all-lowercase rule on 16 December 2026; the rule has changed before, so confirm
with the owner before a tree-wide change of case. Marcellus labels and headings
render in capitals through CSS (`.font-sc`, `.label`, `.action`); their source
text stays in sentence case, which assistive technology reads.

Case does not change where it is behavior or signed:

- Text inside signed or armored material (`public/fiona.asc`,
  `public/canary.asc`, anything clearsigned). The canary statement spells dates
  in lowercase through `statementDate` and `statementDateTime` in
  `lib/iso-date.ts`; `formatLongDate` is the display form.
- Code identifiers, paths, URLs, package and command names, env var names,
  flags, object keys and strings the code compares against a fixed value.
- A name its owner styles in lowercase (openbunny, tickerbox, gpg).

A post's article text is signed through `public/posts.asc` (§7), so a case
change in a post needs the owner's `bun run manifest sign`.

Text uses American English spelling, the owner's decision of 21 December 2026,
which replaced British English. `cspell.json` sets `en-US` and `typos.toml` sets
`locale = "en-us"`, so `just check` rejects a British spelling. Dates keep their
`en-GB` form (`lib/iso-date.ts`), which the signed canary statement and its
archives carry. Signed text keeps the spelling it was signed with until the
owner re-signs it: the British spellings in signed post text pass only through
the `cspell.json` override that names those files and `typos.toml`'s
`extend-words`. A name a third party defines keeps its spelling: `cancelled()`
in GitHub Actions, veraPDF's `--flavour`, `aria-labelledby`.

## 2. The display name is "Fiona"

`canary.displayName` in `lib/canary/canary.ts` is `"Fiona"`, the value pages,
metadata and structured data render. The heading of `/cv` shows the CV's full
name from `cv/cv.json` (§13).

`canary.userId` joins `canary.name`, `"fiona"`, and `canary.email` into
`"fiona <mail@fiona.sm>"`, which must equal `public/fiona.asc`'s primary user
id: `ascFailures` in `lib/canary/asc-gate.ts` fails `verify-asc` (§4) on any
difference. Changing it needs a new key binding.

## 3. Design system

The site carries the look of the owner's Thalassa site, defined in this
repository: nothing is loaded from Thalassa or a shared theme package.

- Light mode only. `app/globals.css` declares the palette as custom properties
  in `:root` and maps them into Tailwind in `@theme inline`;
  `lib/site/brand-colors.ts` repeats the colors that icons, share cards and the
  manifest use, and `tests/unit/brand-colors.test.ts` checks each against
  `app/globals.css`. Paper `--paper`, a navy ink scale (`--ink-deep`, `--ink`,
  `--ink-mid`), `--ink-pale` for rules and `--ink-wash` for washed grounds.
- Every radius token is `0`. A rounded corner is a regression.
- One border: `1px var(--line)` (`--ink-pale`). A rule is decorative; a control
  is named by its text, so the pale rule is its only boundary.
- A page section is a `BandSection` (`components/band-section.tsx`): its heading
  on a full-width `--ink-deep` band (`--ink-wash` text, 10.48:1), its content in
  the 62ch text column (`columnClass` in `components/prose.ts`) or, with `wide`,
  the 76ch `wideColumnClass` that posts and `/canary` use. The band carries a
  heading, not content, and is not card chrome. At most two sections on a page
  wrap content in a filled ground distinct from `--paper`; a post page's two are
  the manifest note and the cite block. A `CommandLine`, a `Screenshot` and the
  latest-post banner in `SiteBar` do not count.
- One accent, `--accent` (`--ink-soft`, 4.59:1 on paper), marks state only:
  valid, current, signed. An element that shows it carries `data-state`.
  `--expired` marks the expired state.
- Two type families, both self-hosted from `@fontsource` through
  `next/font/local` in `app/fonts.ts` (§5 forbids a remote font host): Marcellus
  (`font-sc`, `.label`) sets tracked capitals for labels, navigation and page
  titles; Cormorant Garamond (`font-display`, `font-mono`) sets prose and every
  literal. Cormorant Garamond loads its `latin` subset, with `latin-ext` as a
  fallback it does not preload; Greek and mathematical characters, which neither
  subset carries, fall to `Cormorant Garamond Fallback` in `app/globals.css`,
  Times New Roman scaled to Cormorant Garamond's metrics. Literals, digests and
  fingerprints use lining tabular figures; an inline `code` takes its sentence's
  size and face. Formulas use `MathFormula`
  (`components/blog/math-formula.tsx`), which typesets TeX at build time into
  inline SVG paths in New Computer Modern, so they render in every engine,
  including Safari in Lockdown Mode. Each formula's TeX is its SVG `<title>`,
  part of the signed article text. The SVGs carry no `style` attribute (§5).
- Every page renders inside `SiteFrame` (`components/site-frame.tsx`): the
  latest-post banner, the site navigation, the published-files row, `main#main`
  and `SiteFooter`, the one footer. A page opens with `PageHead`
  (`components/page-head.tsx`) and the status pages with `Notice`. The bar
  states no path: a page is located by its heading and the underlined section,
  not by a breadcrumb trail, though the same route still produces the
  machine-readable `BreadcrumbList`.
- The mark is the sun over a wave, drawn from `lib/images/mark.ts` by
  `SunWavesMark`, the share cards and `bun run icons`. The home page draws
  `Seascape`, whose waves animate only under
  `prefers-reduced-motion: no-preference`. The site has no raster artwork; an
  image a post shows is content, named by its digest (§10).
- No page scrolls sideways at 320 px. `body` sets `overflow-wrap: anywhere`;
  content that cannot wrap scrolls inside its own `overflow-x-auto` box.
- No visible text is smaller than `0.72rem` (11.5 px), and every link or control
  outside a sentence meets WCAG 2.2 SC 2.5.8: 24 × 24 px, or 24 px clear of its
  neighbors.
- `just check-mobile-layout` (§6) measures this section's rules on every built
  page at 320 px: sideways scroll, the text floor, tap targets, a rounded
  corner, a border other than `1px var(--line)`, the accent outside
  `[data-state]`, and an inline literal off its sentence's size or face.
- Compute every color pairing against its real ground with a WCAG 2.1 contrast
  check (4.5:1 for body text, 3:1 for large text and UI outlines) and state the
  ratio in the commit or in `lib/site/brand-colors.ts`.

## 4. The canary must verify, or the build must fail

The site does not build without a signed statement at `public/canary.asc`,
deliberately. `bun run verify-asc` runs before `next build` in
`bun run build:cloudflare`, the one deploy build. Its entry point,
`scripts/verify-asc.ts`, runs `ascFailures` in `lib/canary/asc-gate.ts`, which
fails the pipeline if `public/canary.asc` is missing, malformed, or does not
clearsign-verify against `public/fiona.asc`, or if the statement's claims
(origin, key location, fingerprint, dates, chained hash) disagree with `canary`
in `lib/canary/canary.ts`. The values each renewal changes live in
`lib/canary/canary-state.json`; `lib/canary/canary-state.ts` validates that file
with zod, and importing `lib/canary/canary.ts` throws when it fails. The gate
also requires `public/.well-known/security.txt` to clearsign-verify and its
signed fields to equal, as a whole, what `buildSecurityTxt`
(`lib/publish/security-txt.ts`) produces from those values, so a change to the
builder or to any value it reads needs a re-signed `security.txt`. It requires
`public/cv.pdf.asc` to be a binary detached signature over the exact bytes of
`public/cv.pdf`, which `bun run build:cv` compiles from `cv/` before it, that
verifies against `public/fiona.asc` and uses SHA-512 (`cvSignatureFailures`), so
a change to `cv/` needs a new signature (§13). Every armored file the gate
reads, `public/posts.asc` included, must also equal the armor gpg itself writes
for the same packets (`canonicalArmor` in `lib/openpgp-armor.ts`), so an added
armor header, a needless dash escape, a trailing space or a CR, none of which a
signature covers, fails the build.

This is intentional: a site that would silently serve without a verifiable
canary is a site that could hide a compromise. Do not make `verify-asc` tolerant
of a missing or unverifiable statement, and do not route around it by calling
`next build` directly in a deploy path.

`lib/canary/canary.ts` enforces the same invariant at render time:
`canary.signedStatement` is a required `string`, and reading it throws when
`public/canary.asc` is absent or unreadable. No page has a degraded "no
statement is published" rendering, so a checkout without `public/canary.asc`
fails `next build` on the pages that render the statement; add the file before
running anything that renders the canary.

Only the owner renews, through `bun run canary renew`
(`lib/renew/canary-renew.ts`), never by hand-running `gpg --clearsign`; an agent
stops at `bun run canary renew --dry-run`, which prints the plaintext without
reading the card. The statement's proof of date is a live Monero block that the
command fetches and checks ([proof of date](README.md#proof-of-date)); a
hand-signed statement has no source for that block and no check against a
fabricated or stale one. Renewal needs two YubiKey touches: the command
rehearses every output file against provisional values first, so a mistake
caught during rehearsal aborts before either touch. It also refuses to start
while an earlier run's `.prev` or `.tmp` file sits beside an output, before the
card is asked for anything, and writes nothing whose armor `verify-asc` would
reject. While the pinned post-quantum phase is not `legacy`, `just resign-pqc`
must follow, or `bun run pqc gate` (§11) fails the next deploy; the command
prints these remaining steps.

## 5. The CSP has one external script exception

`cspDirectives` in `lib/site/security-headers.ts` sets `default-src 'self'` with
every other directive scoped to `'self'`, `'none'`, or `data:` for `img-src`,
except production `script-src` permits the Cloudflare Web Analytics beacon path
`https://static.cloudflareinsights.com/beacon.min.js/`. Cloudflare injects that
script at the edge, with an integrity attribute, from a versioned URL under that
path (`beacon.min.js/v…`), which an exact-URL source would block; the
application adds no script tag. Its reports use the same-origin `/cdn-cgi/rum`
endpoint, so `connect-src 'self'` stays in place. This forbids, anywhere in the
app:

- A font or stylesheet loaded from another origin, or any external script
  besides the named beacon. The `@fontsource` font files are self-hosted for
  this reason (§3).
- A runtime `fetch`, `XMLHttpRequest`, or `WebSocket` to another origin
  (`connect-src 'self'`).
- An inline `style` attribute. `style-src-attr 'none'` blocks it outright, and
  `html-validate`'s `no-inline-style` rule fails an exported page that carries
  one (§6), so a component cannot fall back to `style={{ ... }}` for something
  Tailwind cannot express — find the Tailwind or CSS-file route instead.
- An `onclick="..."` or any other inline event-handler attribute
  (`script-src-attr 'none'`).

Every exported HTML page also carries a CSP `<meta>` directly after its
`<meta charset>`, inserted by `scripts/inject-csp-meta.ts` in `bun run build`,
whose `script-src` lists the SHA-256 of every executable inline script on that
page. The header CSP keeps `'unsafe-inline'`, and a browser enforces both
policies, so an inline script runs only when the page's meta lists its hash; a
page without the meta would fall back to the header's `'unsafe-inline'`.
`tests/unit/csp-meta.build-output.test.ts` therefore fails on any page whose
meta is missing, follows a script-bearing element, or lists other hashes than
the page carries, and the e2e suite proves an injected script is blocked.
[Deployment](docs/deployment.md#the-per-page-csp-meta) owns the rest of the
mechanism.

`next/image` sets an inline style attribute on every image whose `alt` is empty,
so the CSP blocks it on exactly the decorative images, and this repository uses
a raw `<img>` throughout. That is why `@next/next/no-img-element` is off in
`eslint.config.mjs`: its only suggested fix is the one the CSP forbids.

A change that needs an exception to any of these is a change to `cspDirectives`,
made deliberately and reviewed as a security change, not an inline workaround in
the component that hit the wall.

## 6. Gates

Run gates from the justfile, not ad hoc, inside the
[Nix runner](docs/security/NIX_DEVELOPMENT_ENVIRONMENT.md), which supplies the
binaries CI uses and isolates the GnuPG agent. The gates expect dependencies
installed with `bun install --frozen-lockfile --ignore-scripts`
([developer instructions](README.md#developer-instructions)), the flags CI and
deployment use. The justfile's `*_gates` variables own each gate's membership:

- `just check` — the pre-push gate: `check-bun`, spelling (`typos`), Renovate
  config validation, semgrep, `check-shell`, `check-dns`, `check-typst-format`,
  `check-just-format` and `lint-nix`, side by side, since none reads what
  `check-bun` builds. Offline and deterministic. `check-typst-format` runs
  `typstyle --diff` on every tracked `.typ` file and fails on any formatting
  change. `check-just-format` runs `just --fmt --check`, and `lint-nix` runs
  `nixfmt --check`, `deadnix --fail` and `statix check` on every tracked `.nix`
  file. `check-shell` runs `shellcheck` on every tracked `*.sh` and
  `.githooks/*`; a sourced script names its shell with
  `# shellcheck shell=bash`. `scripts/test-shell-gate.sh` proves the gate
  rejects an unquoted expansion and a sourced file with no shell directive, and
  accepts a clean script and a named shell. `check-dns` runs `dnscontrol check`
  on `dnsconfig.js`, which holds the zone's records; the owner applies it with
  `dnscontrol preview` and `dnscontrol push`.
- `just check-ci` — `check` plus a lockfile OSV scan and a gitleaks scan of
  committed and pushed history (branches, remote branches, tags and `HEAD`),
  side by side. CI's `check` job runs it. The gitleaks scan sits here rather
  than in `check` because its cost grows with history.
- `just check-merge` — the merge gate: `check-ci`, then
  `just check-mobile-layout`, which loads every page in `out/` at 320 px in
  local Chromium and checks the §3 rules a browser can measure on the export
  `check-bun` built.
- `just check-all` — `check-merge` plus `just test-e2e` (the Playwright suite on
  a `bun run build:cloudflare` export) and `just test-pqc` (which needs the Nix
  shell). Not required to merge.
- `just check-actions` — the workflow files: actionlint, pinact, zizmor and
  act's structural run, which needs a Docker daemon: run `colima start` in
  `nix develop .#agent` first, outside `fiona-run`, whose PATH lacks the macOS
  system tools colima calls, and `colima stop` afterward. act cannot read a Git
  worktree with the `worktreeConfig` extension; run it from a plain clone.
  zizmor runs with the pedantic persona, which also reports a broad workflow
  permission the default persona misses. `just test-actions-check` proves each
  tool accepts `.github/events/fixtures/good.yml` and rejects its bad fixture;
  `bad-false-comment.yml` is not asserted there, because catching a false
  version comment needs `pinact --verify-comment`, which only the networked
  `just verify-actions-pin` in CI's workflow policy job runs.

The Git hooks in `.githooks/` run cheap checks; `just check` is the complete
local gate, which `pre-push` runs. `pre-commit` runs `taplo` on staged TOML,
then `lint-staged --no-stash`: lint-staged's default backup uses `git stash`,
which every worktree of the checkout shares, so a commit in another worktree
could apply or drop the wrong entry. It then refuses a staged fixture whose diff
looks like a credential, a speed bump rather than a secret scanner, because a
pushed credential cannot be recalled.

`just check-bun` runs `bun run check`: one `bun run build`, then every tool in
`package.json`'s `check` script side by side, each reported independently by
`concurrently -g`. The build comes first because `tsc` reads `.next/types` and
the build-output tests and `html-validate` read `out/`; running the build
alongside them would race. Within it:

- `eslint` runs with `--max-warnings=0` and `linterOptions.noInlineConfig`
  (`eslint.config.mjs`), so every warning fails, including the one ESLint
  reports for an ignored `eslint-disable` comment.
- `html-validate` checks `out/**/*.html` and `signature.html` under
  `html-validate.config.mjs`. Its `valid-id` rule is relaxed to the HTML
  standard's definition because published citation anchors contain dots.
- `lychee` (`bun run check:links`) resolves in-tree links and fragments offline
  (`lychee.toml`).
- `taplo` comes from nixpkgs through the Nix runner and checks `./*.toml`,
  `.gitleaks.toml` and `tools/pqc-openpgp/Cargo.toml`.

`just check-semgrep` runs every tracked `.semgrep*.yml`: `.semgrep-comments.yml`
rejects a comment outside its keep list, and `.semgrep-voice.yml` rejects
figurative, purpose-verb, hedging, temporal and first-person-plural wording in
comments, strings and Markdown. Both carry rules only for file types the
repository contains, so a new file type stays unchecked until its rules are
added. A site outside a keep list, or one that quotes banned wording as data,
opts out with `nosemgrep: <rule-id> -- <reason>`.
[Gate configuration](docs/architecture.md#gate-configuration) records the reason
for each exception in the gates' configuration files.

The end-to-end suite drives local Wrangler against the exported site, and its
header assertions cover Cloudflare asset behavior locally. Playwright exits
non-zero when it finds no spec file, so `just test-e2e` needs no guard against
an empty suite. On a push to `main`, CI's `e2e` job tests the export `release`
packed, after checking its SHA-256; on other events it builds the export itself.
CI's `verify` job checks production's headers after each deploy
([deployment](docs/deployment.md#github-ci-deploys-production)).

A colocated `*.test.ts(x)` tests the file beside it. `tests/unit/*.test.ts`
tests a cross-cutting or build-output invariant with no single colocated
subject; a `*.build-output.test.ts` suffix additionally marks one that requires
a prior `bun run build`, and a `*.integration.test.ts` suffix one that runs the
real gpg, shasum, rsopv or sqop, which only `just test-pqc-fixtures` runs.
Shared test helpers live in `tests/support/` (`render-html.ts`,
`build-output.ts`, `nojs.ts`), imported by tests and never matched by vitest's
`include`. `test/*.ts` holds non-test setup and realm-shim files consumed
through `vitest.config.ts`'s `setupFiles`, never a `*.test.ts` spec itself.

Never weaken a gate to get to green — not by loosening an assertion, deleting a
failing case, widening a suppression, or skipping a step. If a gate is wrong,
fix the gate and say so in the commit; if the code is wrong, fix the code.

## 7. The post content manifest must verify, or the build must fail

`public/posts.asc` is a clearsigned manifest attesting to the built `<article>`
text of every listed post — a different claim from signed commits, which attest
to source, not to what a reader's browser receives. `public/posts/<slug>.txt`
publishes that exact text for each post, byte for byte, so a reader with no
access to this repository can still re-derive and check the hash: without it,
re-deriving a hash would need the private normalization source and a local
build, which only someone with repository access has.
[The post content manifest](docs/post-manifest.md) owns the normalization, the
file format, the signing procedure, and the verifier's states and exit codes.

The site does not build without a manifest that verifies, the same invariant §4
states for the canary. `bun run manifest verify` runs after `next build` in
`bun run build:cloudflare` — after, not before like `verify-asc`, because the
manifest hashes the built `<article>` HTML, which does not exist until
`next build` has produced it. It fails the deploy build on any manifest,
article-text or archive defect
([states and exit codes](docs/post-manifest.md#states-and-exit-codes)).
`manifestEnforcementEnabled` in `lib/manifest/manifest-policy.ts` is `true` and
is what makes the command fail rather than report; keep it `true`, and never
pass `--no-enforce` in a deploy path.

`bun run check`, and with it `just check` and `just check-merge`, builds with
`bun run build`, which runs neither `verify-asc`, `manifest verify` nor
`pqc gate`. `bun run build:cloudflare` runs all three, so they run in CI's
`release` job on every push to `main`, in CI's `e2e` job on other events, and
locally in `just check-all` through `just test-e2e`.

A hidden article has an individual clearsigned proof instead of a public
manifest entry (D-347). The proof binds its canonical URL and built article
digest. Only its own page links to the proof. The deploy gates require the
article proof and all signers that the pinned policy requires for the listed
manifest. See
[hidden article signing](docs/post-manifest.md#signing-a-hidden-article).

Only the owner's YubiKey-backed key signs the manifest and individual proofs, as
§4 requires for the canary. Use `bun run manifest sign` for the public manifest
and `bun run manifest sign-article` for an individual proof. `manifest sign`
generates the manifest and clearsigns it in one run: it refuses a card whose key
differs from the classical identity and signer the pinned post-quantum policy
selects, then verifies the signed result against the published public key before
writing it. `--dry-run` prints the generated text without reading the card. An
agent asked to touch the manifest produces that dry-run text and stops there; it
never runs `manifest sign` without `--dry-run`. While the pinned post-quantum
phase is not `legacy`, `just resign-pqc` follows signing (§11).

## 8. `knip` gates in default mode, not `--production`

The gate runs plain `knip`. Vitest's entry globs are part of knip's declared
project graph, so a module or a dependency reachable only from a test counts as
used: a module whose last real consumer was deleted, or a dependency only a
`*.test.ts` file imports, stays green until someone reads for it. Closing that
blind spot is a reading task, not a flag: when a module's only importers are its
own tests, delete it
([search recipe](docs/architecture.md#a-module-used-only-by-its-own-test-passes-the-dead-code-gate)).
Run `knip --production` by hand when sweeping for dead code, and treat each line
as a question rather than a finding.

`knip --production` closes that blind spot and is still the wrong gate here. It
excludes test files from the graph, so every export that exists to be tested
reads as unused — `parseInfo` and `parseBlockHeader` in `lib/renew/monero.ts`,
`zBase32` and `wkdHash` in `lib/publish/wkd.ts` and `hashArticleText` in
`lib/manifest/article-hash.ts` among them. Adopting it means either deleting
tested code or carrying a suppression per export, and a gate read through a
dozen suppressions is not read.

Its output is also wrong here. `lib/canary/renewal-reminder.ts` comes back as an
unused file while `scripts/canary-renewal-check.ts` imports it statically and
`scripts/*.ts!` is a declared production entry.

## 9. Dependency hygiene

Three ways `package.json` can go wrong each have a named owner. An unused
dependency and a phantom one (imported in source but never declared) are
`knip`'s job: its `include` list carries `dependencies` and `unlisted`, and both
fire with a specific package name and, for the phantom case, a file and line. Do
not add a second tool for either — a duplicate checker for an already-checked
defect is machinery that can disagree with the first one later, and the
disagreement itself becomes a thing to debug.

A soft-pinned version — `^1.2.3`, `~1.2.3`, `*`, an `x`/`X` wildcard segment, a
comparator (`>`, `<`, `>=`, `<=`), `||`, a hyphenated range, or a bare dist-tag
like `latest` — is nobody's job but `bun run check-pinned-deps`
(`scripts/check-pinned-deps.ts`, with its rules in `lib/pinned-deps.ts`), part
of `bun run check`. Nothing else in the gate set inspects a version string's
shape: `tsc` and the build only care that an import resolves, not what range let
it resolve; `renovate-config-validator` checks `renovate.json`'s own schema, not
the ranges it would propose or whether its `managerFilePatterns` match tracked
files; `bun install --frozen-lockfile` checks the lockfile against
`package.json`, not whether `package.json`'s strings are exact. A range lets two
installs of the same commit resolve a different version of the same package,
which a lockfile-pinned, reproducible build excludes. The checker scans
`dependencies`, `devDependencies`, `optionalDependencies`, `peerDependencies`,
and every value in `overrides` and `resolutions`, nested ones included. It
accepts an exact version, an `npm:` alias to one, or a
`git+https://github.com/<owner>/<repo>` URL ending in a full 40-character
lowercase commit SHA. Any other URL, host or shorthand fails: a 40-hex fragment
on a tarball URL pins nothing, and no other form is in use. It never visits
`engines` or `packageManager`, where a version string is a tool-version
constraint, not an installable package pin, and a range there is a different
decision this gate does not make.

ESLint 10 runs plugins from `eslint-config-next` outside their declared peer
range ([evidence](docs/security/DEPENDENCY_DECISIONS.md#eslint-10-peer-ranges)).
Until
[eslint-plugin-react#4022](https://github.com/jsx-eslint/eslint-plugin-react/issues/4022)
ships, plant a `react/jsx-key` and a `jsx-a11y/alt-text` violation after any
`eslint-config-next` bump and confirm the lint run reports both.

`package.json`'s `overrides` field pins a transitive dependency past a published
advisory when the parent package still pins the vulnerable version. Each entry
is an exact version, and each stays only until its parent's own release resolves
the fixed version: check with `bun pm why <package>` and delete the entry then.
`just scan-osv` is what reports the advisory, so an override is never added
without a scan naming it; `bun audit` reads the same advisories from the npm
registry and is the one to use when osv-scanner cannot reach `api.osv.dev`.

An advisory with no fixed version gets no override. It gets an entry in
`osv-scanner.toml` only when `bun pm why <package>` shows every path starting at
a devDependency and the vulnerable code never sees untrusted input. The entry
names the one advisory id, states that evidence as its `reason`, and carries an
`ignoreUntil` date, so the scan fails again on that date and the entry is
re-checked rather than forgotten. Any other advisory without a fix keeps the
scan red. Three further cases get an entry, each with an `ignoreUntil` at most
90 days out and a `reason` that names its case, the parent that holds the
version, and the evidence:

- Pinned-parent case: an advisory whose fixed version a pinned parent makes
  unreachable, with no compatible upgrade or patch, when evidence shows the
  vulnerable code path does not run in this repository's use.
- Contained-verifier case: an advisory in one of the two post-quantum verifiers
  that is unreachable as above except that the code runs, when evidence shows
  its only effect is that this verifier accepts input the other rejects, or
  rejects valid input. §11 counts a signature only when both verifiers accept
  it, so either effect ends in a refusal, never an acceptance. The `reason`
  names the test that shows the other verifier rejecting what this one wrongly
  accepts.
- Unmaintained-notice case: an informational `unmaintained` notice with no
  vulnerability and no replacement the pinned parents accept. RUSTSEC-2026-0543
  is this case; it lapses on its `ignoreUntil` date and is re-checked then.

`osv-scanner.toml` holds each entry's evidence, and
[dependency decisions](docs/security/DEPENDENCY_DECISIONS.md#advisory-exceptions)
records each advisory's locked and patched versions.

Renovate reads `package.json`, the workflows, `tools/pqc-openpgp/Cargo.toml` and
`flake.lock`. It proposes a release 2 days after publication and a vulnerability
fix at once, from a workflow that runs every 8 hours
(`.github/workflows/renovate.yml`), and merges nothing (`renovate.json`).
`wrangler.jsonc`'s `compatibility_date` opts into runtime behavior and needs
deliberate review. Changes to `engines.bun` and the Playwright browser revision
need matching release hashes in `flake.nix` when the selected nixpkgs lacks
them. The GnuPG source pin needs upstream release verification and fixture
checks on update.

## 10. Every image file is named by the SHA-512 of its content

An image's file name is the lowercase hex SHA-512 digest of its bytes plus its
extension, for example `public/img/<128 hex characters>.webp`. This covers every
image in the repository and every image the built site serves. The one exception
is `app/favicon.ico`: clients request `/favicon.ico` by fixed path without
reading the page's icon links.

A content name changes whenever the content does, so `/img/:name` is served
`public, max-age=31536000, immutable` (`lib/site/route-headers.ts`). Replacing
an image is therefore a new file and a new reference, never an edit in place;
delete the old file in the same change. A request for a missing `/img/` path
never reaches that rule: the 404 Worker answers it with `max-age=0`
([missing paths](docs/deployment.md#response-headers-and-missing-paths)).

Three sources produce names, and none is hand-typed:

- In-body images: name the file with `shasum -a 512 <file>` and reference the
  resulting `/img/...` path from the page that shows it.
- Icons: `bun run icons` (`scripts/build-favicons.ts`) writes them to
  `public/img/` and regenerates `lib/images/icon-urls.ts`, which
  `lib/site/metadata.ts` and `app/manifest.ts` read. Do not edit `icon-urls.ts`
  by hand.
- Share cards: each `opengraph-image.tsx` takes its exports from `ogCardRoute`
  in `lib/images/og-cards.ts`, whose `generateImageMetadata` gives each card the
  SHA-512 of its bytes as its `id`, so Next writes the card to
  `<route>/opengraph-image/<digest>`. The card is rendered during `next build`;
  nothing is committed, and a canary renewal that changes the card's dates
  changes its name with no extra step. The file has no extension, so its route
  rule in `lib/site/route-headers.ts` sets its `Content-Type`. There is no
  `twitter-image.tsx`: without one, Next fills `twitter:image` and its alt, type
  and size from the Open Graph card; a second card route would only add one more
  rendered file per page.

`tests/unit/image-names.test.ts` fails on any image in the repository whose name
is not its digest. `tests/unit/image-references.build-output.test.ts` fails on
any image URL the built site references that is not a content name or does not
exist, on any `out/img/` file nothing references, and on any share card whose
name is not the digest of its bytes.

A Cloudflare zone feature that rewrites image bytes in transit, such as Polish,
would serve bytes that no longer match the name. Nothing in the repository
detects that; keep such features off for this zone. The same holds for features
that rewrite HTML or inline scripts (Rocket Loader, HTML minification, Zaraz or
other script injection): they change the bytes the per-page CSP meta hashes
cover, and the affected scripts stop running. [Cloudflare](docs/cloudflare.md)
owns the required zone settings and how to read them back.

## 11. The post-quantum trust policy

`lib/pqc/` verifies the post-quantum OpenPGP trust policy (RFC 9980).
`lib/pqc/anchor/pin.json` pins the policy epoch the site must satisfy, and
`bun run pqc gate` enforces it in the deploy build, `build:cloudflare`. While
the pinned phase is `legacy`, the gate fails if anything exists under
`/crypto/`. After activation it requires the chain from `lib/pqc/anchor/0.json`
to end at the pinned policy, every post-quantum signature to verify as a binary
signature with both `rsopv` (rPGP) and `sqop` (Sequoia on OpenSSL), and every
classical signature to verify with OpenPGP.js. Both verifiers are built from
`tools/pqc-openpgp/Cargo.lock`, and the checker refuses a build below the rPGP,
Sequoia and OpenSSL floors `verifierFloors` in `lib/pqc/verifier-floors.ts`
sets. Do not weaken either condition, and do not treat a missing or outdated
verifier as a pass; the gate returns `VERIFIER_UNAVAILABLE` for exactly that
case. Every classical signature and every binding in a classical certificate
uses SHA-512 (`classicalSignatureHash` in `lib/pqc/classical-profile.ts`),
whether or not the policy gives the classical identity a profile. The gate
rejects any other digest on a classical signature and on every user id binding,
subkey binding and cross-certification of every classical certificate a policy
names, a version-2 policy's legacy mail certificate included. The signers,
`canary renew`, `manifest sign` and the ceremony, apply the same rule: each
refuses a classical signature with any other digest and a classical certificate
whose bindings use one.

Each verifier rejects an ML-DSA signature whose hint repeats an index
(GHSA-5x2r-hc65-25f9) on its own: rPGP through ml-dsa 0.1, which rpgpie-sop 0.14
reaches through pgp 0.23, and Sequoia through OpenSSL.
`a_repeated_mldsa_hint_index_is_rejected_by_both` in
`tools/pqc-openpgp/tests/interop.rs` checks both verifiers against such an
encoding of each implementation's signature and fails if either accepts it.

Policy files must stay in RFC 8785 canonical form; `lib/pqc/anchor/` is excluded
from prettier for that reason. Certificate paths a policy names are
content-addressed (`/crypto/keys/<fingerprint>/<sha256>.asc`); never overwrite
or delete one a published epoch names; artifact signature paths name the
signer's fingerprint for the same reason. rPGP verifies only: `rsopv` is built
with the SOP verification subset, and no command, script or document may sign
with rPGP outside `tools/pqc-openpgp/tests`. `sqop` (Sequoia on OpenSSL) is the
single post-quantum signer, so a production key reaches no other implementation;
`rsopv`, the second verifier, has its own parser and RustCrypto arithmetic and
never holds a production key.

Only the owner generates post-quantum keys, signs, including `just resign-pqc`,
and runs `bun run pqc ceremony finalize`, following
`docs/security/PQC_CEREMONY.md`. The CLI refuses TEST-ONLY certificates; fixture
rehearsals run through `just test-pqc`, which runs the Rust interop suite
(`tools/pqc-openpgp/tests`, both implementations driven through the `sop`
library interface) and `lib/pqc/pqc.integration.test.ts`. `nix flake check` runs
the Rust suite (`checks.<system>.pqc-interop`) and GnuPG's upstream suite
(`checks.<system>.gnupg`) in the build sandbox; the CI runners carry both
packages built without their tests. CI's `e2e` job builds both checks and runs
the TypeScript real-signature project and the GnuPG recovery fixtures through
`just test-pqc-fixtures`.

## 12. Articles and other prose

Owner's standing instructions, 8 December 2026, for every post and for every
other piece of prose written on this project's behalf — social drafts (LinkedIn
included), announcements and documentation alike:

- An academic tone everywhere. Measured, precise, free of marketing register: no
  hype, no rhetorical hooks, no manufactured urgency. A claim appears with its
  evidence or its source and is not amplified beyond what that evidence carries.
  This applies with full force to promotional contexts; a LinkedIn draft is
  written like an abstract, not an advertisement.
- Write for cryptographers, mathematicians and software engineers. Assume the
  reader knows the field's basics; explain a concept only when the post's point
  depends on a distinction the reader may not draw unaided.
- Every sentence carries a fact, a measurement, a quotation or a distinction.
  Cut framing, throat-clearing, restatement and decoration; a section needs no
  summary of itself.
- Compression never degrades grammar. Idiomatic full sentences, not telegraphic
  fragments — if a cut makes the prose read like notes, the cut went too far.
- Do not re-explain what an earlier post established. Cite it and move on; a
  prior post's content appears here as a citation, not a summary.

The CV (§13) is exempt: it follows resume conventions.

## 13. The CV

`cv/` holds the CV's only source; the copy in the private resume repository is
frozen. `cv/cv.json` holds every fact the CV states: name, contacts,
correspondence fingerprint, summary, roles, projects and education, in the PDF's
sentence case. Two renderers read it and add no content of their own:
`cv/cv.typ` lays it out with `cv/template.typ` and `cv/dates.typ` into the PDF,
and `app/cv/page.tsx` renders it as written at `/cv` through
`lib/cv/cv-content.ts`, which parses it with a strict schema. A content change
is an edit to `cv/cv.json` alone; it reaches both, and the PDF needs a new
signature (below). `tests/unit/cv-content.build-output.test.ts` fails when a
string from `cv/cv.json` is missing from the built page or the built PDF.
`bun run build:cv` (`buildCv` in `lib/publish/cv-build.ts`), which
`bun run build`, `bun run build:cloudflare` and `just build-cv` run, compiles
`cv/cv.typ` with Typst 0.15.1 (`flake.nix` asserts the version) into
`public/cv.pdf`, which Git ignores. It stamps the footer with the first 12 hex
digits of the last commit that changed `cv/`, suffixed `-dirty` while `cv/` has
uncommitted changes, and sets `SOURCE_DATE_EPOCH` to that commit's committer
time, so the bytes depend on `cv/` alone and match on macOS and Linux. It
refuses a shallow clone, which cannot identify that commit, and fails on any
compiler warning, on a link annotation and on a veraPDF failure for PDF/A-2a or
PDF/UA-1. Only `public/cv.pdf.asc` is committed: after each commit that changes
`cv/`, the owner signs the new build with `bun run cv sign`
(`lib/publish/cv-sign.ts`), which builds the PDF itself and refuses a dirty
`cv/` ([CV PDF publication](docs/deployment.md#cv-pdf-publication)); an agent
stops at `bun run cv sign --dry-run`, which does not read the card.

§2 and §12 do not apply to `cv/`: it uses resume conventions and the full name.
`cv/words.txt` is its spelling dictionary, applied to `cv/**` only. Typst files
carry no comments (`typst-comment-not-kept` in `.semgrep-comments.yml`) and are
formatted by `typstyle -i` (`just check-typst-format`, §6).

- Change CV content only on the owner's request. A fact you do not have is a
  question for the owner, never an inference; an entry removed in Git history
  was removed by the owner, so ask before restoring it.
- Keep the CV on one page, black and white, with no clickable links; the
  template asserts the page limit and the build the absence of links.
- Verify a template change by rendering: run `just build-cv` and inspect the
  page.

## 14. Maximum security

Owner's standing instruction, 10 December 2026: where a security choice admits
several strengths, take the strongest. The rule covers cryptographic algorithms,
parameter sets, key sizes, digests, key-exchange and protocol preferences, and
security settings in configuration, response headers and the zone.

- Rank options by security level: the NIST category for a post-quantum
  algorithm, the classical security strength in bits for any other.
- Signature or key size, signing and verification time, build time and
  convenience are not grounds for a weaker option.
- A weaker option stands only while a named constraint excludes every stronger
  one: the governing standard defines none, a required verifier, device or
  service does not support it, or another section of this file forbids it.
  Record the constraint and its evidence beside the choice: in
  `docs/security/CRYPTO_BOM.md` for a cryptographic use, otherwise in the
  document that owns the setting. A choice with no recorded constraint is a
  finding.
- Re-make the choice when its constraint lifts
  ([re-evaluation triggers](docs/security/CRYPTO_BOM.md#re-evaluation-triggers)).
- Replacing an algorithm, parameter or setting with a weaker one needs the
  owner's explicit decision, whatever the reason.
- The rule selects among options and grants no authority. Key generation,
  signing, policy changes and zone settings stay the owner's (§4, §7, §11, §13).

The pinned policy applies it: ML-DSA-87+Ed448 (ID 31) and SLH-DSA-SHAKE-256s
(ID 34) are the highest parameter sets RFC 9980 defines for a composite and for
SLH-DSA, and every classical signature and binding uses SHA-512 (§11).

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during
`next dev` or `next build` are part of the `experimental.agentUpgrade` workflow.
Follow these reminders' instructions while respecting user instructions
declining upgrades.

<!-- END:nextjs-agent-upgrade -->
