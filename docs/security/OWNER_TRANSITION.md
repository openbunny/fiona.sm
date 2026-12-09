# Owner-operated signing transition

This procedure rotates the classical signing key under the pinned
post-quantum policy ([README](../../README.md#post-quantum-trust-policy)).
Run these steps before the single release commit. Keep
the outgoing classical device, both existing PQ signers and the working mail
identity available. The [custody comparison](DECEMBER_5_TRANSITION.md) and
[local review](TRANSITION_REVIEW.md) describe the choices behind the ceremony.

## Choose hardware and custody

The leading fixture profile is P-521 and the alternate is P-384, both
signing with SHA-512, the one classical digest the signers produce and the
gate accepts
([AGENTS.md §11](../../AGENTS.md#11-the-post-quantum-trust-policy)). The
software verifier accepts v4 and v6 for both. The reviewed card interface
identifies its signing slot with a full
20-byte v4 fingerprint. Use that interface only for v4. Never shorten a v6
fingerprint. Before creating a production key, confirm the model and firmware
of each intended token and check the vendor advisory for that product family.
Keep the existing signing arrangement on affected or unidentified devices.
[Vendor advisory](https://www.yubico.com/support/security-advisories/ysa-2024-03/).

Prefer an offline certification-only primary and two independently generated
signing subkeys on separate eligible devices if both devices are available
and the owner accepts the extra theft exposure. Either subkey satisfies the
classical role. Both must be in the public certificate **before** its bytes
are pinned. A single signer with an offline primary has a different loss
outcome. Importing copies of an exportable key has a different exposure again.
Do not reset an occupied slot. Production key generation, certification and
any card-specific procedure depend on that inventory and choice. Use the
separate Nix owner home described in the [environment guide](NIX_DEVELOPMENT_ENVIRONMENT.md).
Only return public certificate bytes, full fingerprints and the chosen purpose
and expiry. Record the sender and recipient mail clients and versions
separately. Keep current WKD, decryption capability and correspondence until
a complete client trial succeeds. When the correspondence primary changes,
update the fingerprint in `cv/identity.typ`, build the PDF with `just cv`
and publish it ([CV PDF publication](../deployment.md#cv-pdf-publication)). Check its footer and both generated email signatures
against the new correspondence certificate.

## Freeze the policy

Use a private working directory outside the checkout, the Nix store and the
website. Keep secret media separate from this public candidate. Make a
private copy of the exact reviewed sources, current artifacts and history.
Use only reviewed project files. Set `private_checkout` to that copy (mode
0700). Run the following in the project Nix shell from the original checkout.
The Bash variables below stand for actual reviewed paths, identities and
UTC times; `${name:?}` stops a command when `name` is unset, and each block
runs only after the previous one succeeded. Set `curve` to `nist-p521` or `nist-p384`. The policy lifetime cannot exceed 400 days or outlast an
authorised key. Preserve the final newline of the canonical JSON.

```bash
umask 077
```

```bash
pqc-openpgp inspect "${incoming_public:?}" | jq .
```

```bash
flags=(--classical-cert "${incoming_public:?}" --classical-profile "${curve:?}" --signing-subkey "${daily:?}" --issued "${issued:?}" --expires "${expires:?}") && if [[ -n ${spare:-} ]]; then flags+=(--spare-signing-subkey "$spare"); fi
```

```bash
(set -C; bun run --silent pqc ceremony prepare-policy "${flags[@]}" > "${reviewed_policy:?}") && sha256sum "$reviewed_policy" "$incoming_public" && jq '.predecessor,.identities,.artifacts,.correspondence' "$reviewed_policy"
```

`prepare-policy` and `ceremony plan` read each certificate and policy they
are given only as a regular file: a missing path fails with `<path> is
missing`, and a symbolic link, a certificate over 4 MiB or a policy over
64 KiB is refused.

Check the predecessor against the verified current pin. Check both retained PQ
certificates and every required signer and path. Compare the exact input
certificate digest, curve/OID, flags, signing subkeys, validity and bindings.
Record the reviewed policy digest independently. Install the **public** cert
in the private candidate at the content-addressed path named in the policy.

```bash
cert_path=$(jq -er '.identities[] | select(.role=="classical") | .certificate' "${reviewed_policy:?}") && cert_digest=$(jq -er '.identities[] | select(.role=="classical") | .certificateSha256' "$reviewed_policy")
```

```bash
test "$(sha256sum "${incoming_public:?}" | cut -d' ' -f1)" = "${cert_digest:?}" && test ! -e "${private_checkout:?}/public${cert_path:?}" && install -D -m 600 -- "$incoming_public" "$private_checkout/public$cert_path"
```

## Sign the wrappers

Freeze the final reviewed article source before replacing either the outgoing
key or its manifest. Follow [freezing the article HTML](../post-manifest.md#freezing-the-article-html)
and retain the review directory. The private checkout must still contain the
matching outgoing key and manifest for this build.

Open the isolated owner shell in the original checkout. Select the reviewed
signing subkey by its complete fingerprint. Keep the candidate's existing
archives, policy and companion files.

```bash
candidate_flags=(--candidate-root "${private_checkout:?}" --candidate-policy "${reviewed_policy:?}" --candidate-sha256 "${reviewed_policy_sha256:?}" --signing-subkey "${daily:?}")
```

```bash
bun run canary renew "${candidate_flags[@]}" --days "${days:?}"
```

The owner reviews the exact canary plaintext and its new Monero reference in
the private `canary-review-*` directory. The prompt requires the reviewed
digest before asking the card to sign. A signature outside the statement's
declared minute requires a fresh statement and review. The second prompt
covers the exact security.txt plaintext, including the correspondence
certificate. Check the logged public outputs, the unchanged WKD bytes, and
the outgoing archived wrapper and certificate. Review the complete new
statement, including any changed or withdrawn assertion.

Follow the [candidate manifest procedure](../post-manifest.md#preparing-a-successors-manifest)
for the third signature. It freezes the production HTML, generates all
article text in a private directory, checks the plaintext digest before
touch and verifies the returned signature. Place the reviewed new companion
and its content-addressed revision in the private candidate. Compare every
pre-existing revision to its original digest.

## Collect detached signatures and verify

Run the planner from the original checkout. Point it at the outgoing public
site and the fully assembled private wrappers. Set the private key path
variables yourself in the owner shell. These paths are arguments to the
printed signing commands. Set `staging` to a new absolute path outside both
checkouts. Set `commands` to a new file in a private directory outside both
checkouts.

```bash
(set -C; bun run --silent pqc ceremony plan --site public \
  --candidate-policy "$reviewed_policy" --candidate-site "$private_checkout/public" \
  --classical-signing-subkey "$daily" --staging "$staging" \
  --composite-key "$composite_secret" --hash-key "$hash_secret" > "$commands")
```

Review the script in full. Compare its frozen policy and wrapper digests
with the reviewed inputs. Check the selected full identities, destination
paths and exact input for each operation. Each PQ authority signs each
new wrapper. The outgoing classical identity, both retained PQ authorities
and incoming classical identity authorise the policy. Keep the outgoing
device until all authorisations verify. A failed operation requires verifying
each existing output and its input before resuming the same plan.

```bash
bash -euo pipefail "${commands:?}" && bun run pqc ceremony verify --site public --staging "${staging:?}" --json
```

```bash
(cd -- "${private_checkout:?}" && bun run pqc ceremony finalize --site public --staging "${staging:?}" && bun run pqc verify --site public --require-current --json && bun run build:cloudflare)
```

Hash signature outputs after creating them. The full private build checks
the reconciled canary module, archives, article text, signed manifest,
certificates and sidecars. Keep the private journal for retries. Concurrent
changes or a failing gate stop assembly. Paths in trusted private directories
and a cooperative lock are required. The file promotions use individual
renames. After explicit owner confirmation of the public results, compare
the live checkout against the frozen predecessor and assemble the same
verified public bytes and source changes, advancing its pin last. Rerun the
complete release gates there. The owner reviews the final diff, makes one
commit and pushes it. The deployment byte check runs after that future deploy.
