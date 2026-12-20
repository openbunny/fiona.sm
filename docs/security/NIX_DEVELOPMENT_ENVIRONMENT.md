# Nix development environment

The project runner supplies the CLI dependencies for development, verification
and owner ceremonies on aarch64 Darwin and x86_64 Linux. The flake pins the
toolchain. The runner replaces the inherited executable search path and starts
each invocation with a separate GnuPG home.

## Usage

1. From the checkout, inspect the resolved executables and backend versions.

   ```bash
   nix develop .#agent -c fiona-run --preflight
   ```

2. Open the shell and install the locked application packages as the
   [README's developer instructions](../../README.md#developer-instructions)
   describe. The shell reads no personal startup files.

3. Run the required source and fixture checks.

   ```bash
   just check-merge && just test-pqc
   ```

4. For a reviewed hardware ceremony, the **owner** opens a separate shell. Set
   `ceremony_home` to a new absolute directory on owner-controlled secure
   storage, outside the checkout. The command creates it with mode 0700, selects
   the Nix pinentry and retains the directory after exit. Its path must fit the
   platform's Unix socket limit. Import the reviewed public certificate into
   this home before selecting a specific card subkey.

   ```bash
   nix develop .#agent -c fiona-run --owner-home "$ceremony_home"
   ```

## Concepts

The runner uses packages from `flake.lock`, the Cargo lockfile for the two SOP
implementations and the inspector, and `package.json` for the Bun version.
`bun.lock` supplies the application tools, and the flake supplies the Chromium
headless shell the Playwright projects use. GitHub jobs use the runners named in
[deployment](../deployment.md): `quality-runner`, `browser-runner`,
`release-runner`, `deploy-runner`, `policy-runner` and `renovate-runner`. This
shell is the local entry point. The justfile inherits its PATH. The Nix runner
also supplies the scheduled dependency updater.

The default mode disables scdaemon and automatic key retrieval, removes the SSH
agent socket, and removes its private GnuPG home on exit. A runner that does not
call GnuPG skips that home. The owner mode requires a new directory so an
existing agent cannot already own its socket. The runner starts children with a
separate temporary HOME, an offline Cargo vendor directory and a temporary Bun
cache. It forwards a short list of build variables, including `CI` and
`GITHUB_ACTIONS` when the caller set them. Each privileged CI step names its one
credential. Every runner sets `NEXT_TELEMETRY_DISABLED=1`,
`WRANGLER_SEND_METRICS=false`, `DO_NOT_TRACK=1` and
`CLOUDFLARE_CF_FETCH_ENABLED=false`: `next build` sends no telemetry, Wrangler
sends no metrics, Bun uploads no crash report, and local Wrangler uses its
placeholder `Request.cf` instead of downloading one from
`workers.cloudflare.com`. Without the first, Next.js 16.5.0 reported
`Status: Enabled` for `next telemetry status` inside the runner. The bare
`nix develop` shell keeps the caller's environment and sets none of them. Both
GnuPG modes stop only daemons addressed through that home. Other programs still
have the local user's filesystem privileges. Keep ceremony media and test data
outside flake sources. Run flakes from the Git checkout so Nix includes only
indexed files. A path flake requires a separate directory of reviewed public
inputs.

The runner's `bash` and `sh` wrap Bash with `--noprofile --norc`, because Bash
can read startup files for a noninteractive shell whose stdin is a socket. The
development runner sets both `GIT_SSH` and `GIT_SSH_COMMAND` to the pinned
OpenSSH: `GIT_SSH_COMMAND` outranks every `core.sshCommand`, which any
checkout's configuration can set and which itself outranks `GIT_SSH`, so
`GIT_SSH` alone does not pin Git's SSH client.

`fiona-run --preflight` prints the `/nix/store` path of each required executable
and fails if one resolves elsewhere. It prints the versions of GnuPG, Git, Bun,
`rsopv` (rPGP, with its `pqc` feature) and `sqop` (Sequoia and OpenSSL), and in
the owner shell also those of OpenSSL, OpenSSH and rustc. Playwright and
html-validate versions come from `bun.lock`, and the Chromium headless shell
revision from `flake.nix`.

The GnuPG software-only recovery test generates v4 certification primaries and
two independently generated signing subkeys for each candidate. It preserves the
certificate bytes across a GnuPG backup export and restore, requires the
restored subkeys to reject a wrong password, then verifies each exact subkey's
detached signature and digest. Its curves are P-521 and P-384, both with SHA-512
certifications and signatures (`scripts/test-classical-recovery.sh`). This
exercises an exportable software-key backup. Separate nonexportable hardware
keys require their own recovery plan.

The Nix installation, its daemon and trusted cache configuration precede the
runner. The flake defines no additional substituters or trusted keys. A cache
signature authenticates a store object under the configured Nix trust policy.
The signed OpenPGP artifacts have a separate policy. macOS supplies its kernel,
device frameworks and PC/SC services. Darwin hardware eligibility, pinentry
interaction and card signing require owner tests. GnuPG's RFC 9980 encryption
option leaves the two independent PQ signature verifiers in place.

The flake checks `checks.<system>.pqc-interop` and `checks.<system>.gnupg` build
`pqc-openpgp` and GnuPG with their test suites: the Rust interop suite with
disposable keys, and the upstream GnuPG tests. The development shell uses the
same two derivations, so `nix build .#checks.<system>.gnupg` builds the GnuPG
the shell runs; the CI runners carry the same sources built without tests, and
CI's `e2e` job builds both checks. `just test-pqc-fixtures` selects the separate
TypeScript real-signature project; CI runs it before deployment. The exact
upstream GnuPG archive `flake.nix` names is pinned by SHA-256. Its build retains
the nixpkgs libusb discovery change and omits the 2.4-specific FreePG patch
series. The release repairs the 2.5.23 smart card regression. The source archive
matched both release signatures in the distribution keyring shipped by the
previously pinned nixpkgs GnuPG 2.4.9 package.
[Upstream release announcement](https://lists.gnupg.org/pipermail/gnupg-announce/2026q3/000516.html).

`flake.nix` makes these package choices:

- Bun: when nixpkgs' Bun differs from `engines.bun`, the flake replaces the
  package's `passthru.sources` with the release asset `bunReleases` pins,
  because the package's `src` follows `passthru.sources`.
- GnuPG: the build drops `--sysconfdir=/etc`, so the project's binaries read no
  host GnuPG system policy.
- `pqc-openpgp`: the OpenSSL bindings run bindgen, which needs libclang;
  `sequoia-sop` links SQLite for Sequoia's certificate store; the build maps
  `$NIX_BUILD_TOP` to `/build`, because Darwin's build directory is random and
  would otherwise enter the binary.
- Test tools: `expect` drives the ceremony's password prompts in the integration
  test, and Perl supplies the `shasum` the reader-step fixtures run as
  published.
- Language servers: the shell carries the executables the owner's Zed settings
  launch for the repository's languages. On Darwin, `marksman` is the upstream
  release binary, because nixpkgs' package propagates a Darwin sandbox profile
  Nix rejects; its version and hash match dotden's `nix/zed/project-tools.nix`,
  and the fetch names the version, because a fixed-output path depends only on
  its name and hash.
