<!-- markdownlint-disable MD041 -->

<div align="center">
  <img src="./public/img/bd0a1c582aa64034a09953f1571e2782fdae0b481ffc42371b836b1fc92611e7f02ec73b31412729aae840b832052051b5db404ecf532a3a38219451eb273c34.webp" alt="fiona.sm" width="400" />

  <h1>fiona.sm</h1>

  <p>
    <em>Personal site, blog and PGP key canary for fiona</em>
  </p>
</div>

<!-- markdownlint-enable MD041 -->

[![renew by 6 january 2027](https://img.shields.io/badge/renew%20by-6%20january%202027-000000)](https://fiona.sm/canary.asc)

## Abstract

fiona.sm is fiona's personal site: a blog, a CV and a warrant canary at
`/canary`, built as a Next.js static export. This document serves two readers:
anyone verifying the canary or a published post, and anyone changing the site.
The canary is the clearsigned statement at `https://fiona.sm/canary.asc`. A
site that could ship without a verifiable statement could hide a compromise, so
the build fails unless the statement verifies against `public/fiona.asc`
([AGENTS.md §4](AGENTS.md#4-the-canary-must-verify-or-the-build-must-fail)).
Posts carry a narrower guarantee: a clearsigned manifest attests to each
post's normalised article text as the build extracts it, which is published
byte for byte at `/posts/<slug>.txt`, and the build fails when it disagrees
with the built posts. It does not authenticate the HTML a browser receives or
displays
([§7](AGENTS.md#7-the-post-content-manifest-must-verify-or-the-build-must-fail)).

## Usage

### Verify the canary

The signed document is `https://fiona.sm/canary.asc`, not the rendered
`/canary` page.

1. Work in a new, empty directory with a keyring of its own, so no earlier
   download and no key from your own keyring takes part:

   ```bash
   workdir="$(mktemp -d)" && cd "$workdir" && export GNUPGHOME="$workdir/gnupg" && mkdir -m 700 "$GNUPGHOME"
   ```

2. Fetch the public key and the statement; a failed download stops the
   command:

   ```bash
   curl -fsS --fail-early -O https://fiona.sm/fiona.asc -O https://fiona.sm/canary.asc
   ```

3. Import the key:

   ```bash
   gpg --import fiona.asc
   ```

   Alternatively, fetch it by email through the Web Key Directory
   [[2]](#bibliography):

   ```bash
   gpg --locate-keys mail@fiona.sm
   ```

4. Compare the key's fingerprint,
   `4820 FA93 8BA2 573D E08E  4FAD 45B4 B546 0D72 A034`, against a copy
   authenticated over a channel whose binding to fiona you already trust. A
   fingerprint copied from this repository, the site, an unverified email or a
   keyserver does not establish that by itself.

5. Verify the statement, requiring a signature by that key (GnuPG 2.4.1 or
   later), and save the signed text as `canary.asc.signed.txt`:

   ```bash
   gpg --assert-signer 4820FA938BA2573DE08E4FAD45B4B5460D72A034 --output canary.asc.unverified.txt --decrypt canary.asc && mv canary.asc.unverified.txt canary.asc.signed.txt
   ```

   gpg exits with an error unless the statement carries a good signature by
   exactly that key. It writes its output even when the signature is bad or by
   another key, so only the `mv` after a successful check names the file
   `canary.asc.signed.txt`. The warning that the key is not certified with a
   trusted signature reports the local trust database, not the signature. Text
   added before or after the signed block passes this check and is left out of
   `canary.asc.signed.txt`, so read the statement and its renew-by date only
   there.

### Check the proof of date

The statement's proof-of-date lines name a Monero block and its hash:

```text
proof of date: monero block 3822499
e4d17cbc08c1aa9a43adedb57f59ea482968a9e260493e16189bc01032de5c06
```

That block did not exist until it was mined, so the pairing puts a floor under
the signing time: the statement cannot have been written before that block.
Renewals since 7 December 2026 quote the block ten below the chain tip, about
20 minutes deep, so a reorganisation of the newest blocks cannot replace it
after signing; earlier statements quote the tip itself. The number
is that block's own height, not the chain height a daemon reports in its
`height` field. Ask any public Monero node whether that height carries that
hash:

```bash
curl --fail --max-time 20 -sS https://xmr-node.cakewallet.com:18081/json_rpc \
  -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":"0","method":"get_block_header_by_height","params":{"height":3822499}}'
```

In the reply, `result.block_header.hash` must equal the hash in the statement,
and `result.block_header.timestamp` (Unix seconds, UTC) must fall at or before
the signing instant the statement stamps. A block explorer answers the same
question in a browser: <https://xmrchain.net/block/3822499>.

Substitute the height and hash from the statement you fetched.

### Verify a post

Follow <https://fiona.sm/blog/verify-posts>. It checks a post's published text
at `https://fiona.sm/posts/<slug>.txt` against the signed manifest
`https://fiona.sm/posts.asc` with the key above.

### Report a security issue

Email `mail@fiona.sm` about key compromise, duress or a vulnerability. The
public policy is `https://fiona.sm/security-policy.txt`.

## Concepts

### Signed artifacts gate the build

The deploy command (`bun run build:cloudflare`) runs `bun run verify-asc` before `next build` and
`bun run manifest verify` after it. Both check artifacts signed by the key on
the owner's YubiKey. A change to the canary's claims or to a published post's
text therefore cannot pass until the owner signs the regenerated artifact; that
failure is the design, not a broken gate.
[The post content manifest](docs/post-manifest.md) owns the manifest's
normalisation and format.

### Proof of date

The statement's last line quotes a Monero block height and hash fetched at
signing time. `bun run canary renew` takes the block ten below the chain tip,
requires monerospace.org and an independent node to return the same hash and
timestamp for that height, with the timestamp at most 80 minutes before
signing, and rejects a height that does not exceed the published one or
advances implausibly for the time elapsed since the last signing
([AGENTS.md §4](AGENTS.md#4-the-canary-must-verify-or-the-build-must-fail)).
The node query above uses the daemon's `get_block_header_by_height` RPC
[[3]](#bibliography).

### Generated README content

`bun run canary renew` rewrites the renew-by badge and the "Check the proof of
date" section from the newly signed statement. Change their templates in
[`lib/publish/readme-badge.ts`](lib/publish/readme-badge.ts) and
[`lib/publish/readme-proof-date.ts`](lib/publish/readme-proof-date.ts), not
their text in this file.

### Shared libraries

The site consumes published `@openbunny/theme` tokens, self-hosted fonts, and
`@openbunny/react` components. `package.json` pins both packages; `bun.lock`
pins their resolved files. Tailwind scans the component package through the
`@source` entry in `app/globals.css`.

Site adapters keep lowercase copy, dates, and clipboard actions local.
Command blocks use the shared components with those adapters. The theme supplies
woff fonts for social images and woff2 fonts for browsers. Artwork and print
rules stay in the site.

### Post-quantum trust policy

`main` pins post-quantum trust policy epoch 1, phase `dual` (sha-256
`dbfb7a75…cc42`, activated in commit `5828a6d`), and `bun run pqc status`
reports it. `canary.asc`, `posts.asc` and `security.txt` carry the Ed25519
clearsignature plus ML-DSA-87+Ed448 and SLH-DSA-SHAKE-256s detached signatures
under `/crypto/signatures/`. The deploy build runs `bun run pqc gate`, which
requires each pinned post-quantum signature to verify with both `rsopv` (rPGP)
and `sqop` (Sequoia on OpenSSL). Each `canary renew` and `manifest sign` is
followed, in the Nix shell with the key volume attached, by `just pqc-resign`,
which re-signs the changed files with both post-quantum keys. The policy
digest is also distributed outside the site, in the signature of mail from
`mail@fiona.sm`; distribution is not authentication, so check the digest over
a channel whose binding to the owner you already trust.
[docs/security/](docs/security/MIGRATION_READINESS_MATRIX.md) holds the
readiness matrix, threat model, ceremony and evidence records.

### Tool providers

The [project Nix runner](docs/security/NIX_DEVELOPMENT_ENVIRONMENT.md) supplies
Bun, Git, OpenSSH, GnuPG, both independent post-quantum verifiers, Chromium
and the repository gates. Its default shell uses a temporary home and disables
card access. The owner opens a separate ceremony session to sign.

## Developer instructions

Prerequisite: Nix with flakes enabled.

1. Enter the development shell:

   ```bash
   nix develop .#agent -c fiona-run
   ```

2. Install the dependencies without running their lifecycle scripts, as CI
   and every deploy path do:

   ```bash
   bun install --frozen-lockfile --ignore-scripts
   ```

3. Enable the Git hooks:

   ```bash
   git config core.hooksPath .githooks
   ```

4. Serve the site at `https://localhost:3000`. The development script creates
   a one-day self-signed localhost certificate in a private temporary directory.
   A browser may prompt before trusting it.

   ```bash
   bun dev
   ```

With direnv, `direnv allow` loads the flake. Run project commands through `fiona-run` there.
Launch Zed from the shell with `zed .` so it resolves the language servers.
`just actions-check` needs a Docker daemon: run `colima start` first and
`colima stop` afterwards.

Read [AGENTS.md](AGENTS.md) before changing visitor-facing text,
`app/globals.css` or the canary pipeline. Its
[gates section](AGENTS.md#6-gates) owns the checks: `just check` is the
offline pre-push gate, `just quality` is the merge gate, and
`just actions-check` gates the workflow files.
[Adding a post](docs/adding-a-post.md) owns publishing a post,
[deployment](docs/deployment.md) owns the build, deployment and the GitHub jobs, and
[architecture notes](docs/architecture.md) record component decisions. The
owner renews the canary with the YubiKey through `bun run canary renew`.

Contributions follow the openbunny organisation defaults [[1]](#bibliography):
contribution, code of conduct, security and support policies, and the DCO
check on pull requests.

## Bibliography

1. openbunny. Organisation defaults. <https://github.com/openbunny/.github>
2. W. Koch. OpenPGP Web Key Directory. IETF Internet-Draft
   draft-koch-openpgp-webkey-service.
   <https://datatracker.ietf.org/doc/draft-koch-openpgp-webkey-service/>
3. Monero Project. Daemon RPC: `get_block_header_by_height`.
   <https://docs.getmonero.org/rpc-library/monerod-rpc/>
