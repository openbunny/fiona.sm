# The post content manifest

`public/posts.asc` is a clearsigned list of SHA-256 hashes, one per published
blog post, each paired with the post's slug. A signed commit attests to the
source a post was written from; the manifest attests to the article text the
owner built from it and signed.

`public/posts/<slug>.txt` publishes, for each post, the exact string the
manifest hashed, byte for byte, with no extra framing. The file itself is not
signed. A reader with no repository access follows `/blog/verify-posts`:

1. verify `/posts.asc` with `gpg --assert-signer <fingerprint> --decrypt`,
   writing its output to `posts.asc.unverified.txt`, and only if gpg exits 0,
   `mv` that file to `posts.asc.signed.txt`
2. fetch `/posts/<slug>.txt`
3. check it with `shasum -a 256 -c` against the slug's line in
   `posts.asc.signed.txt`

The digest comes from gpg's output, not from the served file, because gpg
accepts unsigned text placed before or after the clearsigned block. gpg also
writes its output when the signature is bad or by another key, so only the
`mv` after a successful check creates `posts.asc.signed.txt`; step 3 fails when
the file is absent. `tests/unit/reader-gpg-steps.integration.test.ts` runs
these commands with real gpg against both attacks.

When gpg exits 0, these commands detect a `.txt` file or a manifest line that
differs from what the owner signed. A reader who runs step 3 in a directory
holding a `posts.asc.signed.txt` from an earlier, unrelated run checks against
that file instead. They do not compare the `.txt` file with the post's HTML: a
host that serves altered HTML beside the genuine `.txt` file passes every
published command. Only a reader who reads the `.txt` file against the page,
or rebuilds the page from source, detects that. `bun run manifest verify`
checks the built HTML, the `.txt` file and the manifest against each other in
the deploy build, which covers the deployed bytes but not what a host serves
later.

## What it attests, and what it does not

A matching hash means the served `/posts/<slug>.txt` is byte-for-byte the
normalised article text hashed when the manifest was last generated and
signed. It says nothing directly about the HTML the reader's browser received;
see above.

It does not attest to:

- markup, inline scripts, or styling inside the post, since none of that is
  hashed
- anything outside the post's `<article>` element: the post's title and
  date (the `<h1>` and `<time>` `PostArticle` renders above it), navigation,
  the masthead, the footer, the bibliography (`References` renders as a
  sibling of `<article>`), and with it every reference's authors, title,
  venue, source url, back-links and the archive url of a self-citation; the
  revision relations `PostRelations` lists; and the cite block. The `[n]`
  citation numbers and any revision digest the prose quotes are inside the
  article and therefore hashed. A matching digest does not authenticate
  which source a number points to
- source history; `git log` and commit signing already cover who wrote what
- a post published after the manifest was last generated and signed
- anything, for a reader who never fetches and checks the manifest. The
  signature proves nothing to someone who does not verify it.
- the moment of reading. A hash that matched when checked an hour ago says
  nothing about what is served now; the only way to know is to check again.

A manifest signed after its content changed proves only that the signer
attested to the content as it stood at signing time, not that the content
has been stable since.

## Normalisation, precisely

Both the generator (`bun run manifest generate`) and the verifier
(`bun run manifest verify`) call the same function,
`extractArticleText` in `lib/manifest/article-text.ts`, so neither can drift
from the other. Given a built page's full HTML:

1. Parse the HTML and find the page's `<article>` element. There must be
   exactly one; zero or more than one is an error, not a post to hash.
2. Within that element, drop `<script>`, `<style>`, and `<annotation>`
   elements (`<annotation>` would hold the TeX beside MathML; no current
   post emits one, because `MathFormula` renders SVG whose `<title>` carries
   the TeX and is hashed as text), and drop any element
   carrying the `sr-only` class (visually hidden, screen-reader only) or
   `aria-hidden="true"` (hidden from assistive technology). The two classes
   of hidden content are dropped for one reason: neither is what the post
   says. `aria-hidden` here is a copy control's caption, a shell prompt
   glyph, a step number — chrome the page draws around the text. The text
   is published at `/posts/<slug>.txt` for a reader to compare against the
   post, so chrome in it reads as a discrepancy in the post.
3. Read the remaining text. At the boundary of each block-level element
   (`p`, `div`, `li`, `h1`–`h6`, `blockquote`, `pre`, `dt`, `dd`, `tr`,
   `caption`, `figcaption`, `table`, `ul`, `ol`, `section`, `header`,
   `footer`) insert a line break; everything else flows inline.
4. Collapse every run of whitespace, including a literal newline from the
   source, to one `U+0020` space, then trim each line.
5. Drop empty lines (left behind by a dropped element or by whitespace-only
   content), and join what remains with a single `\n`.
6. Unicode-normalise the result to NFC.
7. Encode as UTF-8 and hash with SHA-256. The manifest records the digest as
   64 lowercase hex characters.

A reader who wants to check one post by hand reads this list, or reads
`lib/manifest/article-text.ts` directly: the function is the normalisation,
not a description of it that could fall out of date.

## The manifest's format

One plain-text file, `public/posts.asc`, clearsigned in place. A short
lowercase header names the signing key's fingerprint and what the file
attests; the table below it lists one line per post, sorted by slug, as a
64-character hex digest, two spaces, and the slug — the same column
convention `sha256sum` uses. The signed text, truncated after the first
entry (`buildManifestText` writes the header; `bun run manifest generate`
writes one line per published post):

```text
post content manifest for fiona <mail@fiona.sm>
key fingerprint: 4820 fa93 8ba2 573d e08e 4fad 45b4 b546 0d72 a034

each line below pairs the sha-256 of one published post's normalised
article text with its slug. that text is published verbatim at
/posts/<slug>.txt, so re-deriving a hash needs no access to the source:
curl -fsS https://fiona.sm/posts/<slug>.txt | sha256sum

this file does not attest to markup, scripts, or styling; to anything
outside a post's <article> element; to git history (commit signing
already covers that); or to a post published after this file was
generated. a reader who never checks this file against the key above
gains nothing from its existence.

sha256                                                            slug
120458ba6a86934dfa7d0c1b7cddcb50196807c8e685109bfffae28f91c6881c  homebrew-tap
...
```

`lib/manifest/manifest-text.ts` builds and parses this format;
`buildManifestText` and `parseManifestEntries`/`parseManifestFingerprint`
round-trip it exactly.

## Regenerating and signing

For a post signed under the current policy, use a private checkout containing
the reviewed article sources, dependencies, complete `public/` tree and
`lib/pqc/anchor/`. Set `private_checkout` to its absolute path. The signing
commands write into this copy. For a successor policy, follow the
[transition procedure](security/OWNER_TRANSITION.md).

### Freezing the article HTML

Open the project Nix runner from the original checkout. Build the private
checkout's final reviewed blog
sources while its outgoing `public/posts.asc` and matching `public/fiona.asc`
are still in place. Each post verifies that manifest to render its citation
date. Freeze the HTML before rotating either file. The selective build runs
before a new post has the text companion required by the feeds.
[Post rendering](../components/blog/post-article.tsx),
[manifest signing date](../lib/manifest/manifest-signed-at.ts).

```bash
(cd -- "${private_checkout:?}" && NEXT_TELEMETRY_DISABLED=1 node node_modules/next/dist/bin/next build --debug-build-paths 'app/blog/**/page.tsx')
```

```bash
review=$(mktemp -d) && frozen_blog="$review/blog" && mkdir -- "$frozen_blog" && cp -- "$private_checkout"/out/blog/*.html "$frozen_blog/"
```

```bash
(cd -- "$review" && sha256sum blog/*.html > html.sha256 && chmod a-w -- blog/*.html html.sha256)
```

Keep these absolute paths for the remaining commands. A change to article
source requires a new build and review.

### Signing under the current policy

1. From the private checkout, generate the unsigned manifest and the article
   companions. The unsigned manifest goes in the review directory. Its
   signer fingerprint comes from the private checkout.

   ```bash
   cd -- "${private_checkout:?}"
   ```

   ```bash
   bun run manifest generate --build-output "$frozen_blog" --manifest "$review/manifest.txt" --article-text-dir public/posts
   ```

2. Review the sorted manifest, the new article text and its archive. Compare
   previously published revisions with the retained originals. Record the
   SHA-256 of the reviewed plaintext as `reviewed_sha256`.

   ```bash
   sha256sum -- "$review/manifest.txt" && chmod a-w -- "$review/manifest.txt"
   ```

3. **Owner only.** Open the [isolated owner shell](security/NIX_DEVELOPMENT_ENVIRONMENT.md)
   from the original checkout and change directory to the private checkout.
   Restore the absolute
   review paths in that shell. Set `selected_signer` to the complete fingerprint
   of the active classical signing key. A version 2 policy lists its authorised
   subkeys in `classicalProfile.signingKeys`. A version 1 policy uses the
   classical primary. Check the reviewed digest and frozen HTML before signing.

   ```bash
   cd -- "${private_checkout:?}" && (cd -- "${review:?}" && sha256sum -c html.sha256) && bun run manifest sign --signing-subkey "${selected_signer:?}" --expected-sha256 "${reviewed_sha256:?}" --build-output "${frozen_blog:?}"
   ```

   ```bash
   bun run manifest verify --build-output "$frozen_blog" && sha256sum public/posts.asc > "$review/wrapper.sha256"
   ```

4. **Owner only.** Set `composite_key` and `hash_key` to the existing PQ
   secret key paths in the owner shell. From the same private checkout,
   prepare the signing program against its canonical `public/` directory.
   Compare the signer fingerprints, input, and destinations with the active
   policy and the reviewed wrapper. Stop at any mismatch.

   ```bash
   (set -C; bun run --silent pqc resign --site public --artifact /posts.asc --composite-key "${composite_key:?}" --hash-key "${hash_key:?}" > "$review/resign.sh") && test -s "$review/resign.sh" && cat -- "$review/resign.sh"
   ```

   ```bash
   sha256sum -c "$review/wrapper.sha256" && bash -euo pipefail "$review/resign.sh" && bun run pqc verify --site public --require-current
   ```

5. Run the full release build against the signed private candidate. Compare
   the public wrapper, both sidecars and article companions with the original
   checkout before assembly. After the owner confirms the public outputs,
   rerun the release build and source gates on the assembled checkout.
   The owner makes the release commit and pushes it.

   ```bash
   just cloudflare-build quality
   ```

### Preparing a successor's manifest

Before creating the successor wrappers, [freeze the HTML](#freezing-the-article-html)
using the private checkout's reviewed article sources and outgoing key and
manifest. Keep the resulting `frozen_blog` and `review` paths. After
the [owner's canary renewal](security/OWNER_TRANSITION.md#sign-the-wrappers)
has installed the incoming certificate and signed canary in the private
checkout, run the following commands **from the original checkout**.
Use the reviewed policy bytes, their SHA-256 and the full authorised signing
subkey fingerprint selected for the canary (`daily`).

```bash
candidate_flags=(--candidate-root "${private_checkout:?}" --candidate-policy "${reviewed_policy:?}" --candidate-sha256 "${reviewed_policy_sha256:?}" --signing-subkey "${daily:?}")
```

```bash
(cd -- "${review:?}" && sha256sum -c html.sha256) && bun run manifest generate "${candidate_flags[@]}" --build-output "${frozen_blog:?}"
```

Generation creates a fresh `manifest-review-*` directory in the private
checkout and prints its path. Set `review_directory` to that directory. Check
the incoming primary fingerprint, the article text and the archive digests.
Set `reviewed_sha256` to the SHA-256 of the reviewed `manifest.txt`.

```bash
bun run manifest sign "${candidate_flags[@]}" --dry-run --expected-sha256 "${reviewed_sha256:?}" --build-output "$frozen_blog"
```

**Owner only.** From the original checkout in the isolated owner shell,
check the frozen HTML and use the same policy and subkey selection to sign
the private candidate's `public/posts.asc`. The command checks the exact
certificate, signer, digest algorithm and returned plaintext.

```bash
(cd -- "$review" && sha256sum -c html.sha256) && bun run manifest sign "${candidate_flags[@]}" --expected-sha256 "$reviewed_sha256" --build-output "$frozen_blog"
```

```bash
bun run manifest verify "${candidate_flags[@]}" --build-output "$frozen_blog" --article-text-dir "${review_directory:?}/posts" && sha256sum "$private_checkout/public/posts.asc"
```

Copy the reviewed new or updated companions and their content-addressed
revisions from `$review_directory/posts/` into the private candidate's
`public/posts/`. Preserve older revisions. Verify the assembled directory.

```bash
bun run manifest verify "${candidate_flags[@]}" --build-output "$frozen_blog" --article-text-dir "$private_checkout/public/posts"
```

Use the [successor planner](security/OWNER_TRANSITION.md#collect-detached-signatures-and-verify)
for the remaining signatures and the full private release build.

## Verifying

```sh
bun run manifest verify
```

Recomputes every published post's hash from the current build, compares it
against the signed manifest, and separately checks each post's
`<slug>.txt` against both the fresh build and the manifest entry, reporting
distinct states — never collapsed into one. Without flags it reads
`.next/server/app/blog`, `public/posts.asc`, `public/fiona.asc` and the
committed `public/posts`; the deploy build passes the exported copies in `out/`
instead (see "This is enforced"):

| State                 | Meaning                                                               |
| --------------------- | --------------------------------------------------------------------- |
| `matching`            | the built hash and the manifest's hash agree                          |
| `differing`           | both exist for this slug, and disagree                                |
| `missingFromManifest` | the post is published; the manifest has no entry for it               |
| `orphanInManifest`    | the manifest has an entry; `lib/blog/posts.ts` no longer publishes it |

For every post with both a manifest entry and a built page, the article-text
file is checked independently of the state above — the signed manifest and
the committed `.txt` can agree with each other while the `.txt` itself has
drifted, since only the manifest is signed:

| Article text state | Meaning                                                                                         |
| ------------------ | ----------------------------------------------------------------------------------------------- |
| `ok`               | `public/posts/<slug>.txt` is byte-identical to the fresh build and hashes to the manifest entry |
| `missing`          | the post has a manifest entry and a built page, but no committed `.txt` file                    |
| `stale`            | the `.txt` file exists but fails either check above                                             |

Every other entry under `public/posts/` is reported separately as a stray
entry: an unpublished post's `.txt` file (the counterpart to
`orphanInManifest`), any file other than a digest-named revision in an
archive directory, a nested directory, and any symbolic link.

Before any per-post comparison runs, the command checks the manifest itself
and can stop at one of four earlier states instead: the file is missing,
the file exists but is not a clearsigned PGP message, its signature does not
verify against `public/fiona.asc` (wrong signer, a tampered body, or a
declared key fingerprint that disagrees with `lib/canary/canary.ts`), or
`lib/blog/posts.ts` publishes no posts at all — all four reported
distinctly, not merged with each other or with a drift state. The empty
case fails rather than passing: a manifest and a `.txt` set with nothing to
attest to verify nothing.

`bun run manifest verify` exits with a bitwise combination of these codes,
defined in `lib/manifest/manifest-report.ts`:

| Code | State                                                                                                |
| ---- | ---------------------------------------------------------------------------------------------------- |
| 0    | clean: every post, every post's article text file, and every archived revision matches               |
| 1    | at least one post differs                                                                            |
| 2    | at least one published post is missing from the manifest                                             |
| 4    | at least one manifest entry is no longer published                                                   |
| 8    | the signature does not verify against the expected key                                               |
| 16   | the manifest exists but is not signed                                                                |
| 32   | the manifest is missing entirely                                                                     |
| 64   | the verifier itself failed (for example, the build output a published post needs is missing)         |
| 128  | the published post list is empty                                                                     |
| 256  | at least one published, manifested post has no committed `.txt` file                                 |
| 512  | at least one committed `.txt` file is stale against the build, the manifest, or both                 |
| 1024 | an entry under `public/posts/` is neither a published post's `<slug>.txt` nor `<slug>/<sha-256>.txt` |
| 2048 | a published post's current digest has no archived revision at `public/posts/<slug>/<sha-256>.txt`    |
| 4096 | an archived revision, published slug or not, does not hash to the digest in its own file name        |

Codes 1, 2, 4, 256, 512, 1024, 2048, and 4096 can combine (for example, 3
means both a differing post and one missing from the manifest); 8, 16, 32,
and 128 each replace the per-post checks entirely, since nothing about post
content can be trusted once the manifest itself does not verify, or there is
no post for it to verify.

This table is `ManifestRunResult.exitCode`, read directly by anything that
imports `lib/manifest/manifest-run.ts`; it is not what the `verify`
subprocess exits with. A process's exit status is one byte, so 256 and
above cannot reach the command line as distinct numbers. `manifestProcessExitCode`
maps the table above to that one byte, keeping only the fact that zero means
clean and anything else means the run found a defect; `cli/manifest.ts`
passes every table value through it before calling `process.exit`, and
never exits on the raw value directly. A script that reads only the
command's numeric exit status sees 256 and 512 both as nonzero and nothing
more; read the printed message, or call `runManifestGate` directly, to tell
them apart.

## This is enforced

`bun run manifest verify` runs after `bun run build` in
`bun run build:cloudflare`, against the exported site: `--build-output
out/blog --article-text-dir out/posts --manifest out/posts.asc --public-key
out/fiona.asc`. It runs after, not before like `verify-asc`, because the
manifest hashes the built `<article>` HTML, which the build has to produce
first. `lib/manifest/manifest-policy.ts`'s
`manifestEnforcementEnabled` is `true`, the single named place that decides
whether drift fails the run, and `bun run manifest verify` reads it as the
default for its `--enforce` flag: no deployment command passes `--enforce`
explicitly, so flipping the constant back to `false` would turn all of
them back into a report-only run. This sits alongside, and does not
replace, the canary's own hard invariant in `lib/canary/canary.ts` and
`scripts/verify-asc.ts`: the site refuses to build without a signed canary
statement exactly as before, and now also refuses to build without a
manifest whose signature verifies and whose hashes match.

Pass `--no-enforce` to report drift without failing a single invocation,
for diagnosis; none of the deployment commands does.

### What had to hold before enforcement could gate a deploy

Wiring `bun run manifest verify` into each deployment build
required confirming one precondition first, mirroring how `verify-asc` was
wired in deliberately rather than by default: rebuilding unchanged source
must reproduce byte-identical normalised article text on every build.

The manifest hashes the article element alone rather than the page because
the raw page HTML can differ between clean builds in content outside
`<article>` (for example, bundler chunk hashes). Two clean builds of the
same source must produce identical normalised text for every post. If a future change to how posts render ever makes two
clean builds of the same source disagree on a post's normalised text,
enforcing on that is not safe: it would fail a deploy for no content reason
and teach the owner to ignore the gate. Re-run the two-build comparison
after a change to `lib/manifest/article-text.ts` or to how a post's
`<article>` is composed, and confirm it still holds.

The owner's signing key lives on a YubiKey and needs a physical touch, which
an agent never triggers; only a human can produce or refresh a signature.
The enforcement model this implies is: the owner signs the manifest locally,
on their own machine, and commits the result; CI and the build only ever
verify what is already committed, never sign. That model holds only if the
owner's local build and CI's build agree on every post's normalised text —
the same precondition as above. The signing procedure passes the frozen
`out/blog/*.html` to `bun run manifest sign`, and the deploy build passes its
own `out/blog` to `bun run manifest verify`; without `--build-output` both
read `.next/server/app/blog/*.html`. Each comes from a `next build` of the
same committed source. The same precondition is what lets
`bun run manifest verify` compare the `<slug>.txt` file against CI's own
fresh build byte-for-byte rather than only by hash: it is the owner's local
build, not CI's, that produces the committed `.txt` file, and the two are only
guaranteed to agree because both come from the same `next build` run against
the same committed source.

## Tests

`lib/manifest/*.test.ts` covers the normalisation (whitespace collapsing,
annotation and `sr-only` stripping, NFC, the one-`<article>` requirement),
the four drift states, the three article-text states (`ok`, `missing`,
`stale`, the last covering both a byte mismatch against a fresh build and a
hash mismatch against the manifest), an orphaned `.txt` file, and the
empty-post-set failure. There is no real signature to test against, since only
the owner can produce one, so the signature tests generate an ephemeral
OpenPGP key at test time, sign a fixture manifest with it, and verify
against that, following the precedent in `lib/openpgp-armor.test.ts`.
Covered: a valid signature, a signature by a key that never signed the
manifest, a body altered after signing, and a manifest that never attempted
a signature at all.
`lib/manifest/manifest-run.test.ts` calls both the enforcing and the
report-only path directly against fixtures, and asserts
`manifestEnforcementEnabled` is `true`.
`tests/unit/post-manifest.build-output.test.ts` runs the whole pipeline
against this repository's real build output, requiring `bun run build` to
have run first, the same convention the no-JS content tests use.

## Citing a post

`components/blog/cite-block.tsx` prints a plain and a BibTeX citation for
each post, both carrying the post's sha-256 and the date the manifest
holding it was signed. A citation to this site therefore states what the
post said, not only where it lives: a reader resolves the digest against
`/posts/<slug>.txt` and `/posts.asc` by the steps on `/blog/verify-posts`.

The digest attests the text as the manifest had it on the date printed
beside it, and nothing more. Revising a post changes its digest, so a
citation carrying an older one no longer matches `/posts/<slug>.txt` or the
current manifest, and the reader comparing them learns the post was revised
after that date. The older digest still resolves through the archive below.
That is the reason the date is printed with the digest rather than the
digest alone.

Every revision stays published. `bun run manifest generate` writes each
post's text twice: to `public/posts/<slug>.txt`, which always holds the
current revision, and to `public/posts/<slug>/<sha-256>.txt`, named by the
digest of its own content. A citation therefore keeps resolving after the
post is revised: the reader fetches the archived file its digest names and
hashes it.

That archive needs no signature to be trustworthy for what it claims. The
file name is the digest, so a reader who fetches
`/posts/<slug>/<digest>.txt` and finds it hashes to `<digest>` has the exact
bytes the citation referred to, whoever served them. The signature on
`public/posts.asc` is a separate claim, about the current revision, and the
manifest attests only that one. Proving that this site once attested a
superseded digest needs the signed manifest from that time, which this
repository keeps in git history and does not publish.

`bun run manifest verify` fails when a published post's current digest has
no archived file (exit 2048), and when any archived file, including one of a
post no longer published, no longer hashes to the digest its own name claims
(exit 4096). The second is the check that makes the archive worth citing: an
archive nobody verifies is a promise, not a record.

Archived revisions are served `immutable` with a one-year lifetime, as are
the content-addressed images under `/img/`. These are the only route headers
rules exempt from `must-revalidate`, because each URL names the digest of
what it returns and so can never correctly return anything else.
`lib/site/route-headers.test.ts` pins that exemption to the content-
addressed routes.

`lib/site/metadata.ts`'s `citationMetadata` emits the Highwire
(`citation_*`) and Dublin Core (`DC.*`) `<meta>` tags that reference
managers read. Each post page also carries a schema.org `BlogPosting` in an
`application/ld+json` block (`lib/site/structured-data.ts`), whose
`encoding` names `/posts/<slug>.txt` as the post's plain text. `PostArticle`
renders that block outside `<article>`, so it never enters the hashed text
and adding or changing it needs no re-signing. The block is a data block,
not a script: `lib/site/inline-script-hashes.ts` gives it no CSP hash.
