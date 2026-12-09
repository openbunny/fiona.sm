# Test fixtures

Static inputs a unit test cannot generate at run time.

`clearsigned-sha1.asc`, `clearsigned-sha256.asc` and
`clearsigned-hash-signer.asc` pin the SHA-1 floor in
`lib/openpgp-armor.test.ts`. OpenPGP.js refuses to create a SHA-1 signature,
while an attacker's gpg does not, so the trio was generated once with gpg in
a throwaway `GNUPGHOME`, discarded with its key afterwards. The signer key:

```sh
gpg --batch --pinentry-mode loopback --passphrase "" \
  --quick-generate-key "weak fixture <weak@example.invalid>" rsa2048 sign never
```

The signed statements, over `msg.txt` containing
`statement signed for the hash floor test` and one newline:

```sh
gpg --batch --pinentry-mode loopback --passphrase "" \
  --digest-algo SHA1 --clearsign --output clearsigned-sha1.asc msg.txt
```

```sh
gpg --batch --pinentry-mode loopback --passphrase "" \
  --digest-algo SHA256 --clearsign --output clearsigned-sha256.asc msg.txt
```

The exported public key:

```sh
gpg --batch --export --armor weak@example.invalid > clearsigned-hash-signer.asc
```

The SHA-256 file proves the signer key itself is accepted, isolating the
hash as the one rejected variable. The same public key is the RSA sample for
`algorithmFromPublicKey`, which saves the unit suite an RSA key generation.
