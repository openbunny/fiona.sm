# AGENTS.md

Rules for anyone or anything changing this repository. Read this before
touching visitor-facing text, `app/globals.css`, or the canary pipeline.

Publishing a blog post: follow `docs/adding-a-post.md`.

## 1. Lowercase

All visitor-facing text is lowercase. Exceptions, and only these:

- Text inside signed or armored material (`public/fiona.asc`,
  `public/canary.asc`, anything clearsigned) — changing its case breaks
  signature verification.
- Anything where case is behaviour: code identifiers, paths, package and
  command names, env var names, flags, object keys, strings the code
  compares against a fixed value.
- Real people's surnames in a bibliography.
- Mathematical notation.

A string that fails none of the above and still has a capital letter in it
violates the rule.

This rule has been reverted and reinstated more than once in this project's
history. Before running a tree-wide lowercase sweep, confirm with the owner
that it is still current rather than assuming this file is up to date — a
rule this document states can still have been superseded by an instruction
you have not seen.

## 2. The display name is "fiona"

No surname, no initial, lowercase. `canary.displayName` in
`lib/canary/canary.ts` already carries this and is the value pages render.

`canary.name` in the same file is a separate field, also `"fiona"`, used to
build the PGP identity string `scripts/verify-asc.ts` checks against
`public/fiona.asc`'s primary user id. The key's primary user id is
`"fiona <mail@fiona.sm>"`, and `canary.name` matches it, so
`bun run scripts/verify-asc.ts` has nothing to flag on this point. Confirm
`canary.name` still matches the primary user id after any future key or
display-name change rather than assuming the two stay in sync on their own.

## 3. Design system

- Light mode only. `:root` sets `color-scheme: light` explicitly in
  `@openbunny/theme/css/tokens.css`, which `app/globals.css` imports. There
  is no dark variant to keep in sync.
- Every radius token (`--radius-sm` through `--radius-4xl`, defined in
  `@openbunny/theme/css/tokens.css`) is `0`. A rounded corner anywhere on the
  page is a regression, not a style choice.
- One border width: `1px`, always `var(--line)`. Do not introduce a second
  border color or weight; a heavier or lighter rule reads as a second
  system next to the first.
- At most two sections on a page carry card chrome (a filled ground,
  distinct from `--paper`, wrapping a block of content). A page that
  needs a third has confused emphasis with decoration; cut back to two
  before adding container styling to a third section. A post page's two
  are the manifest note and the cite block. The count covers page
  sections, not blocks inside a post's body: a `CommandLine` or a
  `Screenshot` carries the same `bg-paper-inset` ground and does not
  count toward it. Site chrome does not count either: the latest-post
  banner that `SiteBar` renders above every page's path bar carries the
  hire-me banner's `--sprout-fill` ground and `1px var(--line)` border.
  It shows the latest post, or the second latest on the latest post's
  own page (`bannerPostFor` in `lib/blog/posts.ts`). Text on that ground
  is `--foreground` (10.17:1) or `--ink` (5.44:1); `--muted` is 3.73:1
  there and fails body-text contrast.
- One accent, `var(--sprout)`, used structurally — state (valid/signed),
  a rail, a rare emphasis mark. It is not a decoration color; if a use
  does not mark a state or a structural role, it does not qualify.
- Two type families, both loaded from self-hosted `@openbunny/theme` assets
  (no remote font host — the CSP forbids one; see §5): Courier Prime is
  the voice (`--font-display`, `--font-sc`, body copy, headings, prose)
  and JetBrains Mono is the machine (`--font-mono`, code, commands,
  fingerprints, anything quoting a literal value).
  A literal inside Courier Prime text is a `<code>` element with no size
  class, and a mono link wraps its text in one: `app/globals.css` gives
  `code` its sentence's size and, through `font-size-adjust`, Courier
  Prime's x-height (`--font-display-ex`). At equal size JetBrains Mono's
  x-height is 22% taller, so a digest set otherwise reads larger than the
  words around it.
  Formulas use neither family and no web font: `MathFormula`
  (`components/blog/math-formula.tsx`) typesets TeX with MathJax at build
  time into inline SVG paths in New Computer Modern, so they render the
  same in every engine, including Safari in Lockdown Mode, which blocks
  web fonts and MathML. Each formula's TeX is its SVG `<title>`, so it is
  part of the signed article text. Glyph paths are defined once per page
  and referenced with `<use>`; the SVGs carry no `style` attribute (§5).
- `PageShell` from `@openbunny/react` fixes the content measure at
  `max-w-[65ch]`. Build new pages inside it rather than setting a
  competing max-width.
- `Plate` from `@openbunny/react` renders a page's masthead artwork: an
  animated lossless WebP that a `<picture>` swaps for a static
  first-frame PNG under `prefers-reduced-motion`, both named by a
  `PlateAsset` constant (`animatedSrc`, `staticSrc`) in
  `lib/images/plates.ts`. The browser fetches only the one it shows, and
  React emits no preload for an image inside `<picture>`. Keep a plate's
  animation and static PNG updated together — a new mark or a motion
  change to one needs the other changed in the same commit. `Logo` (`components/logo.tsx`) is
  `Plate` fixed to `HOME_PLATE` and is the brand identity shown on the home
  page and on any route added without a plate of its own. A blog post is
  the exception: it carries its own artwork or none, never `Logo`, so a
  post never shows two pieces of artwork at once. The blog index
  (`/blog` and `/blog/page/N`), `/canary`, `/blog/verify-posts`, and
  `/privacy` each carry their own plate instead (`BLOG_PLATE`, `CANARY_PLATE`,
  `VERIFY_PLATE`, `PRIVACY_PLATE`),
  and the three status pages
  (`app/not-found.tsx`, `app/error.tsx`, `app/global-error.tsx`) each carry
  their own as well (`NOT_FOUND_PLATE`, `ERROR_PLATE`,
  `GLOBAL_ERROR_PLATE`). A page's plate is a one-line change: swap which
  constant it passes to `Plate`, in `lib/images/plates.ts` or at the call
  site, not a hardcoded path.
- A blog post may declare its own artwork, shown on that post's own page
  only — never on the blog index, which keeps `BLOG_PLATE` regardless.
  Declare it as a `PlateAsset` constant in `lib/images/plates.ts` and set
  `artwork` to that constant on the post's entry in `lib/blog/posts.ts`; a
  post with no `artwork` field renders nothing in that position, not a
  fallback plate and not an empty placeholder. Its files live in
  `public/img/` under content names (§10), never `public/blog/`, which
  would collide with the `/blog` route itself.
  `BlogPost["artwork"]` is a `PlateAsset`, so a post cannot declare an
  animation without its static PNG; the type makes that incomplete
  declaration unrepresentable, not merely discouraged. An animation must
  loop forever (WebP loop count 0) — one that does not plays once and then
  freezes on the page. `docs/adding-a-post.md` step 2 has the conversion
  from GIF, which keeps every frame pixel-exact and the GIF's timing. Every plate's
  integer-scale and `image-rendering: pixelated` rules in `@openbunny/react/styles.css`
  apply here too; choose the display width once the real asset's native
  size is known, the same way `BLOG_PLATE` and `CANARY_PLATE` did.
- No page scrolls sideways at 320 px. `body` sets `overflow-wrap: anywhere`
  in `app/globals.css`, so a digest, url or fingerprint wider than its box
  breaks inside itself without a per-component class. Content that cannot
  wrap, such as a typeset formula or a `whitespace-nowrap` line, scrolls
  inside its own `overflow-x-auto` box, as `MathFormula` does.
- No visible text is smaller than `0.72rem` (11.5 px), and every link or
  control outside a sentence meets WCAG 2.2 SC 2.5.8: 24 × 24 px, or 24 px
  clear of its neighbours.
- `just mobile-layout` (§6) measures this section's rules on every built
  page at 320 px: sideways scroll, the text floor, tap targets, a rounded
  corner, a border other than `1px var(--line)`, the accent on an
  element outside `[data-state]`, and inline mono text in Courier Prime
  text off that text's size or x-height. An element that shows a state in the
  accent carries `data-state` naming it, so the gate can tell state from
  decoration. Where `@openbunny/react` breaks a rule, `app/globals.css`
  overrides it in one marked block until the package is fixed.
- `SiteFooter` (`components/site-footer.tsx`) is the one footer, rendered on
  every route. A page needing different footer content changes `SiteFooter`
  itself; it does not get its own footer component.
- Every color pairing in `app/globals.css` is computed against its real
  ground, not chosen by eye — two muted swatches that look alike can
  differ widely in contrast, and that failure is silent until a reader
  with low vision hits it. Verify a new or changed pairing with a WCAG
  2.1 contrast-ratio check (4.5:1 for body text, 3:1 for large text,
  borders, and UI outlines) against the actual background it will sit
  on, not against white or a placeholder ground. This repo has no
  checker script committed; run the check by hand before landing a
  color change and state the ratio in the commit or PR, since nothing
  else records it.

## 4. The canary must verify, or the build must fail

The site does not build without a signed statement at `public/canary.asc`,
deliberately. `bun run verify-asc` (`scripts/verify-asc.ts`) runs before
`next build` in `bun run build:cloudflare`, the one deploy build, and it
fails the pipeline if `public/canary.asc` is missing, malformed, or
does not clearsign-verify against `public/fiona.asc`, or if the statement's
claims (origin, key location, fingerprint, dates, chained hash) disagree
with the constants in `lib/canary/canary.ts`. Every armored file it reads,
`public/posts.asc` included, must also equal the armor gpg itself writes for
the same packets (`canonicalArmor` in `lib/openpgp-armor.ts`), so an added
armor header, a needless dash escape, a trailing space or a CR, none of which
a signature covers, fails the build.

This is intentional: a site that would silently serve without a verifiable
canary is a site that could hide a compromise. Do not make `verify-asc`
tolerant of a missing or unverifiable statement, and do not route around
it by calling `next build` directly in a deploy path.

`lib/canary/canary.ts` enforces the same invariant at import time:
`canary.signedStatement` is a required `string`, and reading it throws when
`public/canary.asc` is absent, unreadable, or otherwise fails — there is no
degraded "no statement is published" rendering anywhere in the app. A fresh
checkout without `public/canary.asc` therefore cannot import
`lib/canary/canary.ts`, let alone build; add the file before running
anything that touches the canary.

Renew only through `bun run canary renew` (`lib/renew/canary-renew.ts`), never
by hand-running `gpg --clearsign`. The statement's proof of date is a live
Monero block height and hash quoted at signing time, and the renewal command
is what fetches that block, ten below the chain tip so a reorganisation of the
newest blocks cannot replace it, requires two hosts to agree on its hash,
checks its height exceeds the currently published one, and rejects an advance
implausible for the time elapsed since the last signing — a hand-signed
statement has no source for that block and no check against a fabricated or
stale one. Renewal needs two YubiKey touches: the command rehearses every
output file against provisional values first, so a mistake caught during
rehearsal aborts before either touch. It also refuses to start while an
earlier run's `.prev` or `.tmp` file sits beside an output, before the card is
asked for anything, and writes nothing whose armor `verify-asc` would reject.

## 5. The CSP has one external script exception

`lib/site/security-headers.ts` sets `default-src 'self'` with every other
directive scoped to `'self'`, `'none'`, or `data:` for `img-src`, except
production `script-src` permits the Cloudflare Web Analytics beacon path
`https://static.cloudflareinsights.com/beacon.min.js/`. Cloudflare injects
that script at the edge from a versioned URL under that path
(`beacon.min.js/v…`), which an exact-URL source would block, with an
integrity attribute;
the application does not add a script tag. Its reports use the same-origin
`/cdn-cgi/rum` endpoint, so `connect-src 'self'` stays in place. In practice
this forbids, anywhere in the app:

- A font or stylesheet loaded from another origin, or any external script
  besides the named beacon. Theme font assets are self-hosted for this
  reason.
- A runtime `fetch`, `XMLHttpRequest`, or `WebSocket` to another origin
  (`connect-src 'self'`).
- An inline `style` attribute. `style-src-attr 'none'` blocks it outright,
  so a component cannot fall back to `style={{ ... }}` for something
  Tailwind cannot express — find the Tailwind or CSS-file route instead.
- Each exported HTML page carries, directly after its `<meta charset>` and
  before any script, style or script preload, a
  `<meta http-equiv="Content-Security-Policy">` whose `script-src` lists the
  SHA-256 of every executable inline script on that page
  (`lib/site/csp-meta.ts`, applied by `scripts/inject-csp-meta.ts` in
  `bun run build`); JSON-LD (`components/json-ld.tsx`,
  `type="application/ld+json"`) is a data block that never executes, so it
  needs no hash. The header CSP keeps `'unsafe-inline'` and every other
  directive, including those a meta element cannot carry
  (`frame-ancestors`). A browser enforces both policies, so an inline
  script runs only when the page's meta lists its hash; the e2e suite
  proves an injected script is blocked. A page without the meta would fall
  back to the header's `'unsafe-inline'`, which is why
  `tests/unit/csp-meta.build-output.test.ts` fails the build on any page
  whose meta is missing, follows a script-bearing element, or lists other
  hashes than the page carries. The same test fails a page whose
  `<meta charset>` lies past the first 1024 bytes, beyond which a browser
  stops looking for it, or that `lib/site/route-headers.ts` does not serve as
  `text/html; charset=utf-8`; the 404 Worker sets the same type. Keeping
  hashes out of `_headers` keeps them clear of Cloudflare's 2000-character
  line and 100-rule limits however many inline scripts a page or a Next
  release emits. In the meta, `'unsafe-inline'`
  stays only as the CSP1 fallback, ignored once a hash is present; a page
  with no inline script gets none. Development also allows
  `'unsafe-eval'`.
  `script-src-attr` allows nothing — no `onclick="..."` or other inline
  event-handler attribute.

`next/image` sets an inline style attribute on every image whose `alt` is
empty, so the CSP blocks it on exactly the decorative images, and this
repository uses a raw `<img>` throughout. That is why
`@next/next/no-img-element` is off in `eslint.config.mjs`: its only
suggested fix is the one the CSP forbids.

A change that needs an exception to any of these is a change to
`securityHeaders`, made deliberately and reviewed as a security change, not
an inline workaround in the component that hit the wall.

## 6. Gates

Run from the justfile, not ad hoc:

- `just check` — the pre-push gate: spelling, Renovate config validation,
  semgrep. Offline and deterministic.
- `just quality` — the merge gate: `check` plus `just mobile-layout`, a
  lockfile OSV scan and a gitleaks history scan. `just mobile-layout` loads
  every page in `out/` at 320 px in local Chromium and checks the §3 rules
  a browser can measure; it reads the build `just bun` makes before it.
- `just exhaustive` — `quality` plus the Playwright end-to-end suite and
  `just pqc` (which needs the Nix shell). Not required to merge.
- `just bun` (called by the gates above and directly) runs `bun run check`,
  which builds the site once and then runs `prettier`, `eslint`,
  `tsc --noEmit`, `markdownlint`, `cspell`, `editorconfig-checker`,
  `taplo`, `knip`, `vitest`, `stylelint`, `html-validate`, and
  `check-pinned-deps` concurrently,
  each reported independently by `concurrently -g`. The build comes first
  because `tsc` reads `.next/types` and the build-output tests read `out/`;
  running the build alongside them would race.

The end-to-end suite drives local Wrangler against the exported site. Its
header assertions cover Cloudflare asset behavior locally; verify production
headers against the deployed origin with `curl -I` after cutover. The export's
`_headers` is generated from `lib/site/route-headers.ts`, one pattern rule
per route in Cloudflare's own syntax (`:name` placeholders, at most one
`*`), so the rule count does not grow with posts, images or revisions.
Cloudflare applies `_headers` by request path even to a 404, so a pattern
such as `/img/:name` would cache a missing file as immutable; that is why
no request for a missing path reaches the assets' rules. `wrangler.jsonc`
sets `not_found_handling: "none"` and a `main` script, `worker/index.ts`,
which Cloudflare invokes only when no asset matches: it serves `404.html`
with status 404 and `public, max-age=0, must-revalidate`, and Cloudflare
applies no `_headers` rule to a Worker's response. Real files never run
the Worker, so they stay free and are never rate-limited. A missing signed
archive or `/canary/:date.asc` is therefore never cached, with no positive
`s-maxage` or `stale-while-revalidate`.

A colocated `*.test.ts(x)` tests the file beside it. `tests/unit/*.test.ts`
tests a cross-cutting or build-output invariant with no single colocated
subject; a `*.build-output.test.ts` suffix additionally marks one that
requires a prior `bun run build`, and a `*.integration.test.ts` suffix one
that runs the real gpg, shasum, rsopv or sqop, which only
`just pqc-fixtures` runs. `test/*.ts` holds non-test setup and
realm-shim files consumed through `vitest.config.ts`'s `setupFiles`, never
a `*.test.ts` spec itself.

Never weaken a gate to get to green — not by loosening an assertion,
deleting a failing case, widening a suppression, or skipping a step. If a
gate is wrong, fix the gate and say so in the commit; if the code is wrong,
fix the code.

## 7. The post content manifest must verify, or the build must fail

`public/posts.asc` is a clearsigned manifest attesting to the built
`<article>` text of every published post — a different claim from signed
commits, which attest to source, not to what a reader's browser receives.
`public/posts/<slug>.txt` publishes that exact text for each post, byte for
byte, so a reader with no access to this repository can still re-derive and
check the hash: without it, re-deriving a hash would need the private
normalisation source and a local build, which only someone with repository
access has. `docs/post-manifest.md` has the normalisation, the file format,
and the regeneration and signing commands; this section states what that
document depends on.

The site does not build without a manifest that verifies, the same
invariant §4 states for the canary. `bun run manifest verify` runs after
`next build` in `bun run build:cloudflare` — after, not before like
`verify-asc`, because the manifest hashes the built
`<article>` HTML, which does not exist until `next build` has produced it.
It fails the pipeline on any of, each a distinct state in
`lib/manifest/manifest-gate.ts` and a distinct exit code in
`lib/manifest/manifest-report.ts`:

- `public/posts.asc` absent (exit 32).
- Present but not a clearsigned PGP message (exit 16).
- Clearsigned, but not by the key `lib/canary/canary.ts` names, or the
  manifest's declared fingerprint disagreeing with that key, or the signed
  body not matching the signature (exit 8).
- The published post list is empty (exit 128) — nothing for the manifest or
  the per-post checks below to attest to, failed rather than passed
  vacuously.
- A published post's built hash differing from the manifest's entry for it
  (exit 1) — a stale manifest is exactly what "up to date" excludes.
- A published post with no entry in the manifest (exit 2).
- A manifest entry for a post `lib/blog/posts.ts` no longer publishes
  (exit 4).
- A published, manifested post's `public/posts/<slug>.txt` missing
  (exit 256).
- That file present but not byte-identical to the freshly built article
  text, or its own sha-256 disagreeing with the manifest's entry (exit 512)
  — the manifest can verify while this unsigned companion file has drifted
  from it, which is exactly what this check closes.
- An entry under `public/posts/` that is neither a published post's
  `<slug>.txt` nor an archived revision `<slug>/<sha-256>.txt`, both regular
  files (exit 1024): an unpublished post's current text, any other file, a
  nested directory or a symbolic link.
- A published post's current digest with no archived revision at
  `public/posts/<slug>/<sha-256>.txt` (exit 2048) — a citation carrying that
  digest would resolve to nothing.
- An archived revision, published slug or not, whose content no longer
  hashes to the digest its own file name claims (exit 4096). The archive is addressed by content, so this
  is the check that makes it worth citing; an archive nobody verifies is a
  promise rather than a record.

Exits 1, 2, 4, 256, 512, 1024, 2048, and 4096 combine bitwise when more than one
post or check drifts; 8, 16, 32, and 128 each replace the per-post checks entirely, since
nothing about post content can be trusted once the manifest itself does not
verify, or there is no post for it to verify; 64 means the verifier itself
failed, for example because the build output a published post needs is
missing.

These are `ManifestRunResult.exitCode` values, not the process's exit
status: a process exit status is one byte, so a value of 256 or above
reaches the command line as a status that cannot be told apart from another
one in that range by its number alone. `manifestProcessExitCode` in
`lib/manifest/manifest-report.ts` is the one place that maps the richer
value to what `process.exit` receives, keeping only the invariant that zero
stays zero and every other value still fails the command;
`cli/manifest.ts` calls it, never `process.exit` on the raw value. The
printed message is what still names the exact defect past that point.

`lib/manifest/manifest-policy.ts`'s `manifestEnforcementEnabled` is `true`
and is the one named place that decides this: `bun run manifest verify`
reads it as the default for its `--enforce` flag, so it is what makes the
deploy commands above fail on drift rather than only report it. Flipping
the constant back to `false` turns both of them back into a report-only
run; pass `--no-enforce` to report drift without failing a single
invocation, for diagnosis; no deployment command passes it.

This is not duplicated in `just check`, `just quality`, or `just
exhaustive`. Those gates build the site (via `bun run check`, see §6) but
never run `verify-asc` either, so neither of this repository's two
signed-artifact invariants is re-checked there: the deploy command
sequence — `bun run build:cloudflare` —
is where a built artifact's signature is the thing
under test, and `just`'s gates are where the source is. Leaving both
invariants out of `just` is the consistent choice; wiring one in without
the other would be the inconsistency.

Only the owner's YubiKey-backed key signs the manifest, the same
restriction §4 states for the canary: sign through `bun run manifest sign`
(`lib/manifest/manifest-sign.ts`), never by hand-running `gpg --clearsign`.
`manifest sign` combines generating the manifest and clearsigning it into
one run: it checks the card's fingerprint against the one
`lib/canary/canary.ts` names and refuses to sign on a mismatch, then
verifies the signed result against the published public key before writing
it. `--dry-run` prints the generated text without
reading the card. An agent asked to touch the manifest produces that
dry-run text and stops there; it never runs `manifest sign` without
`--dry-run`.

## 8. `knip` gates in default mode, not `--production`

The gate runs plain `knip`. That carries a known blind spot: a module
reachable only from a test counts as used, so a module whose last real
consumer was deleted stays green until someone reads for it.

`knip --production` closes that blind spot and is still the wrong gate
here. It excludes test files from the graph, so every export that exists
to be tested reads as unused — `parseInfo` and `parseBlockHeader` in
`lib/renew/monero.ts`, `zBase32` and `wkdHash` in `lib/publish/wkd.ts`
and `hashArticleText` in `lib/manifest/article-hash.ts` among them.
Adopting it means either deleting tested code or carrying a suppression
per export, and a gate read through a dozen suppressions is not read.

Its output is also wrong here. `lib/canary/renewal-reminder.ts` comes back as an
unused file while `scripts/canary-renewal-check.ts` imports it
statically and `scripts/*.ts!` is a declared production entry.

Closing the blind spot is a reading task, not a flag: when a module's
only importers are its own test and nothing else, delete it. Run
`knip --production` by hand when sweeping for dead code, and treat each
line as a question rather than a finding.

## 9. Dependency hygiene splits across two checkers, by defect class

Three ways `package.json` can go wrong each have a named owner. An
unused dependency and a phantom one (imported in source but never
declared) are `knip`'s job: its `include` list carries `dependencies`
and `unlisted`, and both fire today with a specific package name and,
for the phantom case, a file and line. Do not add a second tool for
either — a duplicate checker for an already-checked defect is machinery
that can disagree with the first one later, and the disagreement itself
becomes a thing to debug.

A soft-pinned version — `^1.2.3`, `~1.2.3`, `*`, an `x`/`X` wildcard
segment, a comparator (`>`, `<`, `>=`, `<=`), `||`, a hyphenated range,
or a bare dist-tag like `latest` — is nobody's job but
`scripts/check-pinned-deps.ts`, run as `bun run check-pinned-deps` and
wired into `bun run check`. Nothing else in the gate set inspects a
version string's shape: `tsc` and the build only care that an import
resolves, not what range let it resolve; `renovate-config-validator`
checks `renovate.json`'s own schema, not the ranges it would propose;
`bun install --frozen-lockfile` checks the lockfile against
`package.json`, not whether `package.json`'s strings are exact. A range
lets two installs of the same commit resolve a different version of the
same package, which is exactly what a lockfile-pinned, reproducible
build is supposed to prevent — the gate exists because nothing else in
this list closes that gap. The checker scans `dependencies`,
`devDependencies`, `optionalDependencies`, `peerDependencies`, and every
value in `overrides` and `resolutions`, nested ones included. It accepts
an exact version, an `npm:` alias to one, or a
`git+https://github.com/<owner>/<repo>` URL ending in a full 40-character
lowercase commit SHA. Any other URL, host or shorthand fails: a 40-hex
fragment on a tarball URL pins nothing, and no other form is in use. It
never visits `engines` or `packageManager`, where a version string is
a tool-version constraint, not an installable package pin, and a range
there is a different decision this gate does not make.

A dependency whose only importer is a `*.test.ts` file is invisible to
`knip` for the same reason §8 gives for a module in general: vitest's
entry globs are part of knip's declared project graph, so a test-only
consumer reads as a real one. That blind spot applies to a dependency
exactly as it applies to a module — closing it is the same reading task
§8 names, not a new flag here either.

ESLint 10 runs with three plugins that `eslint-config-next` brings in
outside their declared peer range: `eslint-plugin-react`,
`eslint-plugin-jsx-a11y` and `eslint-plugin-import` still declare eslint 9
at most, and ESLint 9 is end-of-life. Their rules were checked on ESLint 10
by linting the tree and by planting a `react/jsx-key` and a
`jsx-a11y/alt-text` violation, both reported. A rule that calls an API
ESLint 10 removed crashes the lint run, so this gap fails loudly rather
than passing a file unchecked. It closes when
[eslint-plugin-react#4022](https://github.com/jsx-eslint/eslint-plugin-react/issues/4022)
ships; re-run the planted check after any `eslint-config-next` bump until
then.

`package.json`'s `overrides` field pins a transitive dependency past a
published advisory when the parent package still pins the vulnerable
version. Each entry is an exact version, and each stays only until its
parent's own release resolves the fixed version: check with
`bun pm why <package>` and delete the entry then. `just osv` is what
reports the advisory, so an override is never added without a scan
naming it; `bun audit` reads the same advisories from the npm registry
and is the one to use when osv-scanner cannot reach `api.osv.dev`. An advisory with no fixed version gets no override. It gets an
entry in `osv-scanner.toml` only when `bun pm why <package>` shows every
path starting at a devDependency and the vulnerable code never sees
untrusted input. The entry names the one advisory id, states that
evidence as its `reason`, and carries an `ignoreUntil` date, so the scan
fails again on that date and the entry is re-checked rather than
forgotten. Any other advisory without a fix keeps the scan red. Three further
cases get an entry, each with an `ignoreUntil` at most 90 days out and a
`reason` that names its case, the parent that holds the version, and the
evidence:

- An advisory whose fixed version a pinned parent makes unreachable, with no
  compatible upgrade or patch, when evidence shows the vulnerable code path
  does not run in this repository's use. RUSTSEC-2025-0144 (`ml-dsa`
  signing; `rsopv` cannot sign), RUSTSEC-2026-0387 (`crypto-bigint` on
  secret integers; `rsopv` handles no secret), RUSTSEC-2023-0071 (`rsa`
  private-key operations; none exist) and RUSTSEC-2026-0620
  (`curve25519-dalek`'s AVX-512 backend; never compiled on stable rustc) are
  this case, all reached through `pgp` 0.21.1, whose requirements exclude
  every fixed release.
- An advisory in one of the two post-quantum verifiers that is unreachable
  as above except that the code runs, when evidence shows its only effect is
  that this verifier accepts input the other rejects, or rejects valid input.
  §11 counts a signature only when both verifiers accept it, so either effect
  ends in a refusal, never an acceptance. The `reason` names the test that
  shows the other verifier rejecting what this one wrongly accepts.
  GHSA-5x2r-hc65-25f9 and GHSA-h37v-hp6w-2pp8 (`ml-dsa` 0.0.4 in `rsopv`) are
  this case.
- An informational `unmaintained` notice with no vulnerability and no
  replacement the pinned parents accept. RUSTSEC-2026-0543 (`chrono`, held by
  `rpgpie` 0.12.1 and `sop` 0.8.2) is this case; it lapses with the other
  entries and is re-checked then.

CI and deployment install `bun.lock` with `bun install --frozen-lockfile
--ignore-scripts`. The source gates expect dependencies already installed.
Run them inside the [Nix runner](docs/security/NIX_DEVELOPMENT_ENVIRONMENT.md).
It supplies the binaries CI uses and isolates the GnuPG agent.

Renovate reads `package.json`, the workflows, `tools/pqc-openpgp/Cargo.toml`
and `flake.lock`. A custom manager covers the `minimatch@>=7` override.
`wrangler.jsonc`'s `compatibility_date` opts into runtime behavior and needs
deliberate review. Changes to `engines.bun` and the Playwright browser
revision need matching release hashes in `flake.nix` when the selected
nixpkgs lacks them. The GnuPG source pin needs upstream release verification
and fixture checks on update.

## 10. Every image file is named by the SHA-512 of its content

An image's file name is the lowercase hex SHA-512 digest of its bytes plus
its extension, for example `public/img/<128 hex characters>.webp`. This
covers every image in the repository and every image the built site
serves. The one exception is `app/favicon.ico`: clients request
`/favicon.ico` by fixed path without reading the page's icon links.

A content name changes whenever the content does, so `/img/:name` is
served `public, max-age=31536000, immutable`
(`lib/site/route-headers.ts`). Replacing an image is therefore a new file
and a new reference, never an edit in place; delete the old file in the
same change. A request for a missing `/img/` path never reaches that rule:
the 404 Worker answers it with `max-age=0` (§6).

Three sources produce names, and none is hand-typed:

- Committed artwork and in-body images: name the file with
  `shasum -a 512 <file>` and reference the resulting `/img/...` path from
  a constant (`lib/images/plates.ts`) or the page that shows it.
- Icons: `bun run icons` (`scripts/build-favicons.ts`) writes them to
  `public/img/` and regenerates `lib/images/icon-urls.ts`, which
  `lib/site/metadata.ts` and `app/manifest.ts` read. Do not edit
  `icon-urls.ts` by hand.
- Share cards: each `opengraph-image.tsx` exports
  `generateImageMetadata`, whose `id` is the SHA-512 of the card it
  renders (`lib/images/og-cards.ts`), so Next writes the card to
  `<route>/opengraph-image/<digest>`. The card is rendered during
  `next build`; nothing is committed, and a canary renewal that changes
  the card's dates changes its name with no extra step. The file has no
  extension, so its route rule in `lib/site/route-headers.ts` sets its
  `Content-Type`.
  There is no `twitter-image.tsx`: without one, Next fills `twitter:image`
  and its alt, type and size from the Open Graph card; a second card
  route would only add one more rendered file per page.

`tests/unit/image-names.test.ts` fails on any image in the repository
whose name is not its digest. `tests/unit/image-references.build-output.test.ts`
fails on any image URL the built site references that is not a content
name or does not exist, on any `out/img/` file nothing references, and on
any share card whose name is not the digest of its bytes.

A Cloudflare zone feature that rewrites image bytes in transit, such as
Polish, would serve bytes that no longer match the name. Nothing in the
repository detects that; keep such features off for this zone. The same
holds for features that rewrite HTML or inline scripts (Rocket Loader, HTML
minification, Zaraz or other script injection): they change the bytes the
per-page CSP meta hashes cover, and the affected scripts stop running.

## 11. The post-quantum trust policy

`lib/pqc/` verifies the post-quantum OpenPGP trust policy (RFC 9980).
`lib/pqc/anchor/pin.json` pins the policy epoch the site must satisfy, and
`bun run pqc gate` enforces it in the deploy build, `build:cloudflare`.
While the pinned phase is `legacy`, the
gate fails if anything exists under `/crypto/`. After activation it requires
the chain from `lib/pqc/anchor/0.json` to end at the pinned policy, every
post-quantum signature to verify as a binary signature with both `rsopv`
(rPGP) and `sqop` (Sequoia on OpenSSL), and every classical signature to
verify with OpenPGP.js. Both verifiers are built from
`tools/pqc-openpgp/Cargo.lock`, and the checker refuses a build below
rPGP 0.21.1, Sequoia 2.6.0 or OpenSSL 3.5. Do not weaken either condition, and
do not treat a missing or outdated verifier as a pass; the gate returns
`VERIFIER_UNAVAILABLE` for exactly that case.

Policy files must stay in RFC 8785 canonical form; `lib/pqc/anchor/` is
excluded from prettier for that reason. Certificate paths a policy names are
content-addressed (`/crypto/keys/<fingerprint>/<sha256>.asc`); never
overwrite or delete one a published epoch names; artifact signature paths
name the signer's fingerprint for the same reason. rPGP verifies only:
`rsopv` is built with the SOP verification subset, and no command, script or
document may sign with rPGP outside `tools/pqc-openpgp/tests`, because its
ML-DSA signing code is affected by RUSTSEC-2025-0144 (`osv-scanner.toml`).

Only the owner generates post-quantum keys, signs, and runs
`bun run pqc ceremony finalize`, following `docs/security/PQC_CEREMONY.md`.
The CLI refuses TEST-ONLY certificates; fixture rehearsals run through
`just pqc`, which runs the Rust interop suite (`tools/pqc-openpgp/tests`,
both implementations driven through the `sop` library interface) and
`lib/pqc/pqc.integration.test.ts`. `nix flake check` runs the Rust suite
(`checks.<system>.pqc-interop`) and GnuPG's upstream suite
(`checks.<system>.gnupg`) in the build sandbox; the CI runners carry both
packages built without their tests. CI's `e2e` job builds both checks and runs
the TypeScript real-signature project and the GnuPG recovery fixtures through
`just pqc-fixtures`.

<!-- BEGIN:nextjs-agent-upgrade -->

## 12. Articles and other prose

Owner's standing instructions, 8 December 2026, for every post and for
every other piece of prose written on this project's behalf — social
drafts (LinkedIn included), announcements and documentation alike:

- An academic tone everywhere. Measured, precise, free of marketing
  register: no hype, no rhetorical hooks, no manufactured urgency. A
  claim appears with its evidence or its source and is not amplified
  beyond what that evidence carries. This applies with full force to
  promotional contexts; a LinkedIn draft is written like an abstract,
  not an advertisement.

- Write for cryptographers, mathematicians and software engineers. Assume
  the reader knows the field's basics; explain a concept only when the
  post's point depends on a distinction the reader may not draw unaided.
- Every sentence carries a fact, a measurement, a quotation or a
  distinction. Cut framing, throat-clearing, restatement and decoration;
  a section needs no summary of itself.
- Compression never degrades grammar. Idiomatic full sentences, not
  telegraphic fragments — if a cut makes the prose read like notes, the
  cut went too far.
- Do not re-explain what an earlier post established. Cite it and move
  on; a prior post's content appears here as a citation, not a summary.

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
