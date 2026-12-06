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

2. Open a shell without personal startup files.

   ```bash
   nix develop .#agent -c fiona-run
   ```

3. Install the locked application packages. The flake supplies the matching
   Chromium headless shell for the Playwright projects.

   ```bash
   bun install --frozen-lockfile --ignore-scripts
   ```

4. Run the required source and fixture checks.

   ```bash
   just quality && just pqc
   ```

5. For a reviewed hardware ceremony, the **owner** opens a separate shell.
   Set `ceremony_home` to a new absolute directory on owner-controlled secure
   storage, outside the checkout. The command creates it with mode 0700,
   selects the Nix pinentry and retains the directory after exit. Its path
   must fit the platform's Unix socket limit. Import the reviewed public
   certificate into this home before selecting a specific card subkey.

   ```bash
   nix develop .#agent -c fiona-run --owner-home "$ceremony_home"
   ```

## Concepts

The runner uses packages from `flake.lock`, the Cargo lockfile for the two SOP
implementations and the inspector, and `package.json` for the Bun version.
`bun.lock` supplies the application tools. GitHub jobs use the runners named
in [deployment](../deployment.md): `quality-runner`, `browser-runner`,
`release-runner`, `deploy-runner`, `policy-runner` and `renovate-runner`. This shell is the local entry point.
The justfile inherits its PATH. The Nix runner also supplies the scheduled dependency updater.

The default mode disables scdaemon and automatic key retrieval, removes the
SSH agent socket, and removes its private GnuPG home on exit. A runner that
does not call GnuPG skips that home. The owner mode
requires a new directory so an existing agent cannot already own its socket.
The runner starts children with a separate temporary HOME, an offline
Cargo vendor directory and a temporary Bun cache. It forwards a short list
of build variables, including `CI` and `GITHUB_ACTIONS` when the caller set
them. Each privileged CI step names its one credential. Every runner sets
`NEXT_TELEMETRY_DISABLED=1`, `WRANGLER_SEND_METRICS=false`, `DO_NOT_TRACK=1`
and `CLOUDFLARE_CF_FETCH_ENABLED=false`: `next build` sends no telemetry,
Wrangler sends no metrics, Bun uploads no crash report, and local Wrangler
uses its placeholder `Request.cf` instead of downloading one from
`workers.cloudflare.com`. Without the first, the installed Next.js 16.5.0
reported `Status: Enabled` for `next telemetry status` inside the runner. The
bare `nix develop` shell keeps the caller's environment and sets none of them.
Both GnuPG modes stop only daemons addressed through that home. Other programs
still have the local user's filesystem privileges. Keep ceremony media and
test data outside flake sources. Run flakes from the Git checkout so Nix
includes only indexed files. A path flake requires a separate directory of
reviewed public inputs.

On 6 December 2026 the Darwin preflight reported GnuPG 2.5.24 with
libgcrypt 1.12.4, Git 2.56.1, OpenSSH 10.6p2, OpenSSL 3.5.9,
Rust 1.99.1, Bun 1.4.5, Node.js 24.22.3, `just` 1.59.0 and curl 8.23.0, each
resolved under `/nix/store`; the runner's `PATH` held no other directory.
`rsopv version --extended` reported rPGP 0.21.1 with PQC enabled. `sqop`
reported Sequoia 2.5.1 and OpenSSL 3.5.9. The runner prints the resolved
store paths on demand. `PLAYWRIGHT_BROWSERS_PATH` named the flake's Chromium
headless shell 159.0.8154.6. Playwright 1.65.2 and html-validate 11.25.0 come
from `bun.lock` and run on that Bun and Node.js. `nix eval --offline` of the
x86_64 Linux agent shell and of every CI runner and check derivation succeeded
on Darwin; evaluation does not build them.

The GnuPG software-only recovery test generates v4 certification primaries
and two independently generated signing subkeys for each candidate. It
preserves the certificate bytes across a GnuPG backup export and restore,
requires the restored subkeys to reject a wrong password, then verifies each
exact subkey's detached signature and digest. Its curves are P-521 with
SHA-512 and P-384 with SHA-384. This exercises an exportable software-key
backup. Separate nonexportable hardware keys require their own recovery plan.

The Nix installation, its daemon and trusted cache configuration precede the
runner. The flake defines no additional substituters or trusted keys. A cache
signature authenticates a store object under the configured Nix trust policy.
The signed OpenPGP artifacts have a separate policy. macOS supplies its kernel,
device frameworks and PC/SC services. Darwin hardware eligibility, pinentry
interaction and card signing require owner tests. GnuPG's RFC 9980 encryption
option leaves the two independent PQ signature verifiers in place.

The local Nix client reported `require-sigs = true`,
`accept-flake-config = false`, trusted users restricted to root, and the
official cache with its named public key. These are configuration observations.
They do not attest to the daemon or a build host.

Building `pqc-openpgp` runs the Rust interop suite with disposable keys, and
building `gnupg` runs the upstream tests. The development shell and the flake
checks `pqc-interop` and `gnupg` use these tested builds; the CI runners carry
the same sources built without tests, and CI's `e2e` job builds both checks.
`just pqc-fixtures` selects the separate TypeScript real-signature project;
CI runs it before deployment. The exact upstream GnuPG 2.5.24 archive is pinned
by SHA-256. Its build retains the nixpkgs libusb discovery change and omits the
2.4-specific FreePG patch series. The release
repairs the 2.5.23 smart card regression. The source archive matched both
release signatures in the distribution keyring shipped by the previously
pinned nixpkgs GnuPG 2.4.9 package.
[Upstream release announcement](https://lists.gnupg.org/pipermail/gnupg-announce/2026q3/000516.html).
