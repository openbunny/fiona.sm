# Post-quantum signing ceremony

The owner runs this procedure. An agent never generates production keys, signs
or finalizes. It moves the trust policy from epoch 0 (`legacy`, classical only)
to epoch 1 (`dual`): two new signing-only v6 identities, ML-DSA-87+Ed448 (RFC
9980 algorithm 31) and SLH-DSA-SHAKE-256s (algorithm 34). The YubiKey's Ed25519
key authorizes them, and both sign the canary, the post manifest and
`security.txt` alongside it. [pqc-threat-model.md](pqc-threat-model.md) states
what the result does and does not prove.

## Usage

The numbered steps activated epoch 1 on 2026-12-04 and 2026-12-05. They stay the
procedure of record:
[renewing the policy and the keys](#renewing-the-policy-and-the-keys) repeats
steps 12 to 15 and 17 to 22, with steps 8 and 9 for a new key, and
[recovering a lost key](#lost-or-compromised-keys) repeats the drill of steps 10
and 11. For a classical key rotation, use the
[transition procedure](OWNER_TRANSITION.md). Review and sign all final candidate
bytes, verify and finalize the public outputs, and pass the full release gate
before the owner's single commit.

Prerequisites: the Nix shell, the YubiKey, and an encrypted location for the new
keys on a machine you trust, outside the repository and any synced folder. The
YubiKey cannot hold ML-DSA or SLH-DSA keys; the new keys are password-encrypted
files. Sign only with `sqop`; `rsopv` verifies and has no `sign` command (see
Concepts). A second machine with a checkout and Nix is needed for the last
check.

Each step names where it runs: your login shell, which holds your Git identity,
commit signing and push credentials; the agent runner,
`nix develop .#agent -c fiona-run`; the owner runner, which step 5 opens; or an
application outside any shell. Both runners start bash with no Git configuration
(`scripts/project-environment.sh`), so the commands below use bash syntax, and
commits and pushes run in the login shell. A runner's `~` is a temporary
directory removed on exit; give every file that must outlive the runner an
absolute path elsewhere.

Steps 1 to 3 prepare the repository, the deploy paths and the zone; 4 to 7 mount
the key volume, open the owner runner, check the YubiKey and sign the files the
ceremony covers; 8 to 15 are the ceremony; 16 to 21 publish the result; 22 and
23 check it in production.

1. Land the post-quantum changeset. Review it and run `just check-merge` in the
   agent runner, then commit and push from your login shell. GitHub CI runs
   `just check-ci` and the e2e suite (`docs/deployment.md`). Until a policy is
   activated, the gate only checks that `/crypto/` is absent, so every build
   path works as before.

2. In the Cloudflare dashboard and GitHub's repository settings, make every path
   that builds `main` able to run the gate once a policy is pinned, or stop it
   building. The gate needs `rsopv`, `sqop` and `pqc-openpgp`, which
   `nix develop .#agent` provides; a path without them fails from the activation
   commit on:
   - **Cloudflare Workers Builds**: disconnect it; GitHub CI's `deploy` job
     deploys `main` after every gate passes (`docs/deployment.md`). Create its
     Cloudflare API token and the `production` environment secret first, and
     confirm one deploy from CI before disconnecting.
   - **GitHub CI**: the `e2e` and `release` jobs build `release-runner` with
     Nix, which puts the three binaries on its `PATH`, before `build:cloudflare`
     runs the gate; `verify` builds it again for the live release check.

   Also confirm that `https://fiona.sm` is served by the Cloudflare Worker
   ([Cloudflare](../cloudflare.md)); the last step verifies that origin.

3. Set the zone to the
   [Cloudflare zone settings](../cloudflare.md#zone-settings) and re-read them
   with the commands there, in the shell its [usage](../cloudflare.md#usage)
   names.

4. In macOS Disk Utility, provision an encrypted APFS volume named `fiona-pqc`,
   the name the following commands expect, and mount it in Finder. Mount it
   before step 5 opens the owner runner, which performs no storage activation.

5. From your login shell in the checkout, open the owner runner as step 4 of the
   [Nix development environment](NIX_DEVELOPMENT_ENVIRONMENT.md#usage)
   describes. It isolates the ceremony from the caller's environment, which a
   bare `nix develop` shell keeps. Set `ceremony_home` to the new absolute
   directory that step requires, outside `/Volumes/fiona-pqc`, which step 11
   detaches:

   ```bash
   nix develop .#agent -c fiona-run --owner-home "$ceremony_home"
   ```

   In the owner runner, check the YubiKey, without resetting it. It keeps its
   role: its Ed25519 key is the classical identity epoch 0 names, it authorizes
   epoch 1, and it co-signs every later policy. A reset destroys that key and
   with it the chain, so do not run `gpg --card-edit` `factory-reset` or
   `ykman openpgp reset`. Nothing is added to the card: no YubiKey firmware
   holds ML-DSA or SLH-DSA OpenPGP keys, so the new keys are the encrypted files
   from steps 8 and 9. Import the published certificate, the only key in this
   GnuPG home, so the YubiKey's signing commands in steps 6 and 13 find their
   key, then confirm the card holds the key whose fingerprint
   `lib/canary/canary-state.json` records, and that you know its user PIN:

   ```bash
   gpg --import public/fiona.asc && gpg --card-status
   ```

   The `Signature key` fingerprint must be
   `4820 FA93 8BA2 573D E08E  4FAD 45B4 B546 0D72 A034`. `canary renew` in step
   6 uses the PIN and a touch, which proves the card signs.

6. In the owner runner, renew the canary, and sign the post manifest if a post
   changed since its last signing. The ceremony signs these files as they are,
   and a fresh canary is signed for 30 days, the statement's lifetime, before
   the next renewal needs new post-quantum signatures. Releasing it is a
   separate rule: CI admits a release only while more than 7 days of that
   lifetime remain ([deployment.md](../deployment.md)):

   ```bash
   bun run canary renew
   ```

   ```bash
   bun run build && bun run manifest generate && bun run manifest sign
   ```

   Commit the renewal and the manifest from your login shell.

7. In the owner runner, confirm the tools and the starting state:

   ```bash
   bun run pqc status
   ```

   ```bash
   just test-pqc
   ```

   `just test-pqc` must pass its Rust interop suite and its integration tests.

8. In the owner runner, generate the composite key. The password is read
   silently from the terminal and passed on a file descriptor, never on the
   command line. It must be at least 16 bytes and differ from the other
   passwords; the key is protected with Argon2id (2 GiB of memory) and
   AES-256-OCB. The new key's fingerprint prints right after the password
   prompt:

   ```bash
   pqc-openpgp generate --profile mldsa87-ed448 --userid "fiona (fiona.sm signing, composite) <mail@fiona.sm>" --key-out /Volumes/fiona-pqc/composite.key --cert-out /Volumes/fiona-pqc/composite.asc --password-file /dev/fd/3 3< <(IFS= read -rs -p "composite key password: " p < /dev/tty; printf %s "$p")
   ```

9. In the owner runner, generate the hash-based key the same way:

   ```bash
   pqc-openpgp generate --profile slhdsa-shake256s --userid "fiona (fiona.sm signing, hash-based) <mail@fiona.sm>" --key-out /Volumes/fiona-pqc/hash-based.key --cert-out /Volumes/fiona-pqc/hash-based.asc --password-file /dev/fd/3 3< <(IFS= read -rs -p "hash-based key password: " p < /dev/tty; printf %s "$p")
   ```

10. In the owner runner, confirm both fingerprints from the certificates and
    keep a record of them outside this machine if you want an unalterable copy
    to compare with the published policy:

    ```bash
    pqc-openpgp inspect /Volumes/fiona-pqc/composite.asc | jq -r .fingerprint && pqc-openpgp inspect /Volumes/fiona-pqc/hash-based.asc | jq -r .fingerprint
    ```

11. In Finder, copy `/Volumes/fiona-pqc` to a second encrypted medium and detach
    the original. In the owner runner, rehearse recovery from the copy. The
    drill proves the copy and each password. Each verify must print a signer:

    ```bash
    printf 'recovery drill\n' > /tmp/drill.txt
    ```

    ```bash
    sqop sign --with-key-password=@FD:3 /Volumes/<backup>/composite.key < /tmp/drill.txt > /tmp/drill.sig 3< <(IFS= read -rs -p "composite key password: " p < /dev/tty; printf %s "$p") && rsopv verify /tmp/drill.sig /Volumes/<backup>/composite.asc < /tmp/drill.txt && sqop verify /tmp/drill.sig /Volumes/<backup>/composite.asc < /tmp/drill.txt
    ```

    Repeat with `hash-based.key` and `hash-based.asc`. In Finder, detach the
    backup and reattach the original volume.

12. In the owner runner, stage the next policy epoch; `<epoch>` is 1 for the
    activation. `--issued` defaults to the current minute and `--expires` to one
    year later; pass both to override them. The policy may last at most 400
    days, and not beyond either new key's expiry (730 days after generation).
    `plan` pins a frozen copy of the site's `fiona.asc`, refuses one whose
    fingerprint differs from the policy's classical key, and stages nothing for
    an artifact that is not a clearsigned statement verifying against
    `fiona.asc`. The phase is the pinned one, or `dual` when that is `legacy`:

    ```bash
    just plan-pqc <epoch>
    ```

    For other values, run
    `bun run pqc ceremony plan --staging /Volumes/fiona-pqc/staging-<epoch> …`
    with `--issued`, `--expires` or `--phase pq`; `pq` is final, and no later
    plan can return to `dual`. `plan` logs the policy's SHA-256 and saves one
    signing command per signature to
    `/Volumes/fiona-pqc/staging-<epoch>.commands`: one password prompt per
    post-quantum key, naming its fingerprint, then a `gpg` command for the
    YubiKey (PIN and touch) and the `sqop sign` commands, which read each
    password from an unexported shell variable on a file descriptor; a final
    `unset` clears them. Run the file as one script. Each command writes its
    signature in a private run directory beside the staging and moves it into
    place only when signing succeeds; artifacts are signed from copies of the
    bytes `plan` verified, and a signature is refused if the live file changed
    since. Record the SHA-256 off the machine with the fingerprints, and read
    `staging-<epoch>/crypto/policy/<epoch>.json` before signing it.

13. Sign, in the owner runner. The recipe runs the saved commands in order and
    stops at the first failure; rerunning it signs everything again. It asks for
    each key's password once, at the start, and the YubiKey for its PIN and a
    touch:

    ```bash
    just sign-pqc <epoch>
    ```

14. In the owner runner, verify the staged result as if it were published, and
    continue only on `authenticated` for `<epoch>`:

    ```bash
    just verify-pqc <epoch>
    ```

15. Promote it, in the owner runner. This copies the files the policy names into
    `public/crypto/` and pins `<epoch>` in `lib/pqc/anchor/`:

    ```bash
    just finalize-pqc <epoch>
    ```

16. Optional, while the volume is mounted: publish a post about the run, as
    `docs/adding-a-post.md` describes (the activation's own post is
    `app/blog/post-quantum-migration/`), then, in the owner runner, sign the
    manifest and add its post-quantum signatures:

    ```bash
    bun run build && bun run manifest generate && bun run manifest sign
    ```

    ```bash
    just resign-pqc /posts.asc
    ```

    A post published later follows `docs/adding-a-post.md`, which ends with the
    same `resign` step.

17. Verify the finalized tree locally in the owner runner, where both verifiers
    exist. `just check` runs the source gates; `build:cloudflare` verifies the
    canary and the post manifest against `fiona.asc`, and its `pqc gate` the
    policy chain and every post-quantum signature with `rsopv` and `sqop`;
    `pqc verify` checks the export as a reader would and, on success, updates
    your rollback-detection state, a file at an absolute path outside the
    runner's temporary home. Nothing here publishes:

    ```bash
    just check
    ```

    ```bash
    bun run build:cloudflare && bun run pqc verify --site out --state /path/to/fiona-pqc-state.json
    ```

18. Leave the owner runner (`exit`), then eject the volume in Finder.

19. Outside this machine, distribute the policy SHA-256 from step 12 through
    channels the site does not control, such as a profile on another service.
    Distribution does not authenticate it: a reader trusts the digest only
    through a channel whose binding to fiona they already trust independently,
    such as direct confirmation over an established authenticated contact. An
    email footer, a keyserver, the repository or another origin the same
    accounts control carries the digest without authenticating it, and a digest
    served only by the site proves nothing about the site.

20. In your login shell, review the full diff and make the commit yourself.

21. Push `main` from your login shell; that push is the release. Do not run
    `bun run deploy`: CI deploys the push, and a local upload would publish the
    commit twice and skip the CI-only gates. CI's `check` (`just check-ci`) and
    `e2e` jobs run on the pushed commit, the `admit` job and the `deploy` job
    refuse it once `main` has moved past it, `release` repeats the
    `build:cloudflare` gates, and `deploy` uploads only that export, matched by
    its SHA-256, before the token is used. Wait for the `verify` job to pass. If
    a job fails for a transient reason, rerun the whole current workflow
    (**Re-run all jobs**): `deploy` accepts only its own attempt's `admit`. If
    it fails for a real reason, fix the cause, commit and push again; rerunning
    an older run is refused. `docs/deployment.md` describes the job and the
    emergency fallback.

22. After the `verify` job passes, verify the live site in the agent runner of
    the second machine against a copy of `/crypto/policy/<epoch>.json` and the
    SHA-256 you recorded in step 12, not one fetched from the site, with the
    state file at an absolute path outside the runner. Then check the production
    headers, and that `/canary` shows the policy's epoch and digest:

    ```bash
    bun run pqc verify --remote https://fiona.sm --trust-anchor /path/to/<epoch>.json --trust-anchor-sha256 RECORDED_SHA256 --state /path/to/fiona-pqc-state.json
    ```

    ```bash
    curl -sI https://fiona.sm/ https://fiona.sm/crypto/policy/<epoch>.json
    ```

23. In your editor, update the state column of
    [MIGRATION_READINESS_MATRIX.md](MIGRATION_READINESS_MATRIX.md).

## Concepts

### Every later signing needs the new keys

After activation, the policy requires detached ML-DSA-87+Ed448 and
SLH-DSA-SHAKE-256s signatures over the exact published bytes of `/canary.asc`,
`/posts.asc` and `/.well-known/security.txt`. `bun run canary renew` rewrites
`canary.asc` and `security.txt`, and `bun run manifest sign` rewrites
`posts.asc`, so each needs two new signatures per changed file. The build gate
fails until they exist, and its error says so. Make them, replacing the files at
`public/crypto/signatures/<artifact>.<fingerprint>.sig`, with the command below,
run in the owner runner with the volume mounted (steps 4 and 5); it runs the
printed script, which checks each new signature against the certificate the
pinned policy names before it replaces a published file
(`bun run pqc resign --composite-key <file> --hash-key <file>` only prints the
script, for review):

```bash
just resign-pqc
```

Historical post-quantum proof is not kept. `canary renew` archives the previous
statement and key under `public/canary/`, and `manifest generate` keeps every
revision of the article text, but `pqc resign` writes the new detached
signatures to the same fingerprint-named paths, so the previous statement's
post-quantum signatures are replaced, not archived. Nothing automates keeping
them, and no published file claims it.

To keep them by hand, copy the outgoing set into a private checkpoint outside
`public/` before `canary renew`, `manifest generate` or a standalone
`manifest sign` replaces an artifact, not only before re-signing:

- the exact bytes of `canary.asc`, `posts.asc` and `.well-known/security.txt` as
  published;
- their detached signatures under `public/crypto/signatures/`;
- every certificate any policy in the signed chain names, under
  `public/crypto/keys/`, including outgoing authorizers from earlier epochs
  after a key rotation, not only the pinned policy's;
- the signed policy chain from `lib/pqc/anchor/0.json` to the pinned epoch, with
  each epoch's policy signatures under `public/crypto/policy/`;
- the pinned policy's SHA-256 as recorded outside this machine, which is the
  trust reference a later check starts from.

A private checkpoint preserves that evidence for a later check. On its own it
does not show that those bytes were ever published.

`just resign-pqc` runs the commands `bun run pqc resign` prints, in order, and
stops at the first failure. `resign` first checks each artifact's classical
signature against the pinned `fiona.asc` and prints nothing if one fails, so run
it after `canary renew` or `manifest sign` has finished. Confirm with
`bun run pqc verify --site public`. `just resign-pqc /canary.asc` limits it to
one file.

### The canary's key scope

The statement signed at 2026-12-04T13:59:12Z predates epoch 1, issued at
16:20:00Z, which named the two post-quantum keys. Its clause 1 covers "the
private key matching the fingerprint published on this page", in the singular,
while `/canary` lists three signing keys. The 2026-12-07 renewal chose
`every-listed` custody, so the current statement asserts sole control of every
listed key; the singular wording survives only in the archived 2026-12-04
statement. The page states which key made the embedded clearsignature, which
keys made the detached signatures and which bytes each covers. It reads clauses
1 and 2 from the verified statement and never treats the unnamed wording as a
custody statement about every listed key (`components/canary/custody-scope.tsx`,
`lib/canary/statement-scope.ts`).

`buildCanaryPlaintext` (`lib/renew/canary-text.ts`) keeps that wording unless
`RenewOptions.custody` is set. A custody choice inserts the identities and
digest of the policy the renewal signs under, the pinned one or the reviewed
candidate, and replaces clauses 1 and 2; clauses 3 to 5 and every other line
stay byte-identical:

- `classical` keeps the existing meaning, one key, and names it by its full
  fingerprint.
- `every-listed` asserts sole control and non-disclosure of every listed private
  key. It is a new custody statement; choose it only if it is true.

`buildCanaryDraft` renders the pinned policy's draft below.
`lib/renew/canary-text.test.ts` fails when this copy differs from it. Every
`[[…]]` slot is unfilled: `canary renew` sets the date, renew-by and Monero
lines, and clauses 1 and 2 wait for the owner's custody choice.
`buildCanaryPlaintext` refuses text that still contains a slot. The draft is not
signed and is not served.

<!-- canary-draft:start -->

```text
i am fiona <mail@fiona.sm>.

this is a pgp key canary.

signing keys named by trust policy epoch 1, sha256:dbfb7a75c394e71622225f0d650ebc261f621cd16e4d1904776be62ed576cc42:
classical: 4820fa938ba2573de08e4fad45b4b5460d72a034
composite: e341a4562d79fbab02e169c9fd830b3fc5ff3ea9285b1d17ea5b02dc8574bc6e
hash-based: 4bac9291f42e340de04a0f7f5ee65db65f392b7ee372aeeda87d9ec6ff72569c

as of [[signing minute, set by canary renew]]:

1. [[owner assertion: choose custody classical or every-listed]]
2. [[owner assertion: follows the choice for clause 1]]
3. i have not been compelled to produce cryptographic keys or plaintext.
4. i have not been served with a secret warrant, gag order, or national security letter.
5. i am not under duress.

if the signature fails to verify against the published key, what you are reading is not what i signed: treat it as tampered with.

if this page is not renewed with a freshly signed statement by [[renew-by date, set by canary renew]], this statement no longer speaks for today. a missed renewal alone is not proof that the key is compromised.

proof of date: monero block [[height, fetched by canary renew]]
[[block hash, fetched by canary renew]]
previous statement: sha256:[[sha-256 of the outgoing public/canary.asc, computed by canary renew]]
```

<!-- canary-draft:end -->

To use it at the next renewal:

1. The 2026-12-07 renewal used `every-listed`. Confirm at each signing that the
   custody of all three private keys is still true; otherwise use `classical`.
2. Without `--custody`, `canary renew` signs the existing unnamed wording. With
   it, the statement names the policy's keys and clauses 1 and 2 follow the
   chosen scope.
3. In the owner runner (step 5), print the exact plaintext with the live block
   and dates. The dry run fetches a Monero block and does not read the card; it
   writes the plaintext alone to stdout and its progress to stderr:

   ```bash
   bun run canary renew --dry-run --custody every-listed
   ```

4. Renew in the owner runner, with the volume mounted (step 4) for the
   post-quantum signatures. The statement takes its date from the signing
   minute, so the dry run's bytes are not the signed bytes; read
   `public/canary.asc` after the touch. Then make both post-quantum signatures
   over each complete new wrapper, `-----BEGIN PGP SIGNED MESSAGE-----` through
   `-----END PGP SIGNATURE-----`, for `canary.asc` and `security.txt`; old
   sidecars never carry over:

   ```bash
   bun run canary renew --custody every-listed
   ```

   ```bash
   just resign-pqc
   ```

5. Build in the owner runner and confirm that `/canary` marks the scope
   `data-scope="named"` and names the active policy's digest.

### Renewing the policy and the keys

A policy is valid for at most 400 days, and `bun run pqc status` warns when
fewer than 60 remain. Renew by mounting the volume and opening the owner runner
(steps 4 and 5), then repeating steps 12 to 15 and 17 to 22 with the same
certificates and a new staging directory for the new epoch. Both verifiers check
each existing sidecar against the exact artifact bytes. A sidecar that fails
needs a new signature. Re-clearsigning the same text changes the wrapper and
requires both PQ keys again. Keys are generated with 730-day validity, and
`pqc status` warns 60 days before one expires. Plan a rotation epoch with newly
generated keys well before that, while the old keys can still sign it: a
rotation needs signatures from both the outgoing and the incoming key. Pass the
new certificates and keys as in step 12, and the replaced keys as
`--outgoing-composite-key` and `--outgoing-hash-key`; each printed prompt names
the fingerprint it expects. With the recipe, generate the new keys under their
own names on the volume, for example `composite-2.key` and `composite-2.asc`
(steps 8 and 9 with those paths), then plan with the incoming names and the
outgoing ones:

```bash
just plan-pqc <epoch> composite=composite-2 outgoing_composite=composite
```

`hash` and `outgoing_hash` name the hash-based files the same way; a key that is
not rotated keeps its current name and needs no outgoing name. A signer whose
key file is not given is refused at planning time, before anything is staged.
Sign, verify and finalize as in steps 13 to 15, then pass the new names to
`just resign-pqc` (`composite=composite-2`) for every later re-signing. Artifact
signatures move to paths that name the new fingerprints, so the old epoch's
files stay as they were. `finalize` also rewrites `signature.txt` and
`signature.html` with the new policy digest; paste them into the mail signature
again.

The current policy requires all three roles on every artifact. Successors must
retain them. The verifier can still parse older schema versions and
independently pinned historical phase values.

For classical rotation, `ceremony prepare-policy` writes the unsigned version 2
successor to standard output. Its inputs are the incoming public certificate,
the selected curve, the full daily signing subkey fingerprint, any spare, and
the validity window. Save it outside the checkout. The policy pins the existing
mail certificate and both PQ certificates and names every allowed classical
signing subkey. Update verifiers before activation. Version 1 readers reject the
new schema.

After the owner creates the three new clearsigned wrappers in a private
candidate site, pass that directory and the reviewed proposal to
`ceremony plan`. The command derives the policy again from the exact public
inputs and checks its digest against the proposal. Each outgoing policy
authority and the incoming classical authority signs the proposal. Both PQ keys
sign each changed wrapper. The signing script takes its policy and wrapper
inputs from private frozen copies. Retain the staging directory and its sibling
`.work` until final verification.

### Deploy paths

The gate runs in the deploy build, `build:cloudflare`, with `--site out`. Before
activation it passes, but only while no `/crypto/` directory exists. After
activation it requires both verifiers, and so do GitHub CI's `e2e` and `release`
jobs, which build the Cloudflare export. Step 2 lists what to change before an
activated commit reaches `main`.

### Partial or failed ceremonies

`plan` creates the staging directory only after planning succeeds and never
overwrites a file. The printed signing script takes `.signing.lock` at the
checkout root. Site writes through `resign` and `finalize` require that
checkout's canonical `public` directory. A symlink or another checkout's public
tree is refused. Read-only verification and planning can read another export.
Keep the staging directory outside the checkout. The signing script never runs
alongside `canary renew`, `manifest generate`, `manifest sign` or `finalize`,
and releases it when it exits. Before asking for any password it compares the
frozen copy of every input and of `pin.json` with the live file and stops if one
changed; nothing is signed then. It creates a private run directory
(`run.XXXXXX`, mode 0700) inside its work directory and writes every signature
there first. Each signature moves into place only after its input is compared
again, and only if no directory sits at the output path; the script stops at the
first failure and removes the run directory on exit. Signatures moved before a
failure stay in place, so rerun the whole script. A re-signing script also
checks each new signature against the certificate the pinned policy names before
replacing a published one, and removes its work directory however it exits.
Passwords are read from `/dev/tty` byte for byte, including leading and trailing
spaces. `verify` changes nothing and fails unless the staging advances the
pinned epoch by exactly one. `finalize` holds the same `.signing.lock`, reads
the pin under it, and accepts only the exact file set the policy names: its
certificates and artifact signatures, and a policy signature from each key that
must authorize it. It reads every staged file once and verifies those exact
bytes from epoch 0 through the pinned epoch to the staged one before it writes
anything. It refuses `.partial` and `.tmp-*` leftovers in the staging,
`public/crypto/` and `lib/pqc/anchor/`, a staging that is not the pinned epoch's
successor, symbolic links and changes to immutable files. A mutable wrapper,
signing certificate or sidecar can be replaced only if its current bytes match
the private predecessor snapshot or already equal the verified output. Preserve
the old bytes in `.work/previous` for review. The command writes the public
files and anchor, checks the promoted policy, updates the email signatures, then
advances the active pin. A failure before that last write leaves the old pin in
place. Rerun after correcting the cause. The file set is recoverable across
interruption and uses a cooperative lock. Parent-directory checks do not protect
a checkout against a concurrent writer bypassing that lock. Identical files and
an identical anchor are accepted on a rerun, and a staging that is already
pinned is reported as finalized only if the published site still verifies. Until
the pin is written, `pqc gate` fails because `/crypto/` exists under a `legacy`
pin, and its error points back to `finalize`. A key generated in an abandoned
run is never published; destroy it with the volume.

### Why rPGP never signs

`sqop`, Sequoia on OpenSSL, is the single post-quantum signer: the ceremony
prints only `sqop sign` commands, so a production key reaches no other
implementation. rPGP is the second verifier, with its own parser and RustCrypto
arithmetic, and verification handles only public data
([AGENTS.md §11](../../AGENTS.md#11-the-post-quantum-trust-policy) forbids
signing with rPGP). `rsopv` is therefore built with the SOP verification subset:
it has no `sign` command and never holds a production key.

### Lost or compromised keys

Recovering on a new machine from the step 11 backup:

1. The owner mounts the recovery copy in Finder as `fiona-pqc`, the volume name
   the ceremony expects (step 4).
2. Insert the YubiKey and open the owner runner as step 5 describes, which
   imports `public/fiona.asc` and checks `gpg --card-status`, so `canary renew`
   can sign.
3. In the owner runner, rerun the step 11 drill against `/Volumes/fiona-pqc` for
   both keys, and compare both fingerprints (step 10) with the pinned policy
   (`bun run pqc status`).
4. In the owner runner, `just check` and `bun run build:cloudflare` must pass
   before the next renewal.

A lost PQ key cannot be replaced without the old policy signers. A policy update
needs signatures from the previous epoch's signers, and a role cannot be
dropped. Losing a key therefore means distributing a new anchor out of band:
announce the new policy digest through channels independent of the site, then
reset `lib/pqc/anchor` deliberately in a reviewed commit. The second encrypted
copy from step 11 exists to make this rare.
