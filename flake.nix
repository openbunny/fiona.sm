{
  description = "fiona.sm: personal site, blog and pgp key canary";

  inputs.nixpkgs.url = "github:nixos/nixpkgs/nixpkgs-unstable";

  outputs =
    { nixpkgs, ... }:
    let
      systems = [
        "aarch64-darwin"
        "x86_64-linux"
      ];
      forEachSystem = f: nixpkgs.lib.genAttrs systems (system: f nixpkgs.legacyPackages.${system});

      bunVersion = (builtins.fromJSON (builtins.readFile ./package.json)).engines.bun;
      # Release archives for an engines.bun that nixpkgs has not packaged yet.
      bunReleases."1.4.5" = {
        aarch64-darwin = {
          asset = "bun-darwin-aarch64";
          hash = "sha256-tda8LhPK8U5XyJZh6J79Bz/xYWW0G/5DiCYWQQYJzRA=";
        };
        x86_64-linux = {
          asset = "bun-linux-x64-baseline";
          hash = "sha256-3LI6GKHC//EtV7zvaW27tC62f94p9DgW7LWVRZokxGM=";
        };
      };
      bunFor =
        pkgs:
        let
          inherit (pkgs.stdenv.hostPlatform) system;
          release =
            bunReleases.${bunVersion}.${system}
              or (throw "flake.nix: no bun ${bunVersion} release hash for ${system}; add it to bunReleases");
        in
        if pkgs.bun.version == bunVersion then
          pkgs.bun
        else
          pkgs.bun.overrideAttrs (old: {
            version = bunVersion;
            # src follows passthru.sources, which this override replaces.
            __intentionallyOverridingVersion = true;
            passthru = old.passthru // {
              sources.${system} = pkgs.fetchurl {
                url = "https://github.com/oven-sh/bun/releases/download/bun-v${bunVersion}/${release.asset}.zip";
                inherit (release) hash;
              };
            };
          });

      gateTools = pkgs: [
        (bunFor pkgs)
        pkgs.nodejs
        pkgs.just
        pkgs.typos
        pkgs.renovate
        pkgs.semgrep
        pkgs.osv-scanner
        pkgs.gitleaks
        pkgs.lychee
        pkgs.actionlint
        pkgs.pinact
        pkgs.zizmor
        pkgs.act
        pkgs.editorconfig-checker
        # `act -n` in `just actions-events` needs a Docker daemon; colima
        # runs one in a Linux VM (`colima start`, `colima stop`).
        pkgs.colima
        pkgs.docker-client
      ];

      # Cloudflare's CLI for zone, bot and certificate settings, which
      # wrangler and cloudflared do not cover (docs/cloudflare-todo.md).
      gnupgFor =
        pkgs:
        pkgs.gnupg.overrideAttrs (old: {
          version = "2.5.24";
          src = pkgs.fetchurl {
            url = "https://gnupg.org/ftp/gcrypt/gnupg/gnupg-2.5.24.tar.bz2";
            hash = "sha256-vxSdAaK5/MDkWJuK6Gl9PVxVfqSO2Vo/pV3TsRh+YDk=";
          };
          # The FreePG patch series and generated configure patch target 2.4.
          patches = [ (pkgs.path + "/pkgs/by-name/gn/gnupg/fix-libusb-include-path.patch") ];
          postPatch = pkgs.lib.optionalString pkgs.stdenv.hostPlatform.isLinux ''
            substituteInPlace scd/scdaemon.c \
              --replace-fail '"libpcsclite.so.1"' '"${pkgs.lib.getLib pkgs.pcsclite}/lib/libpcsclite.so.1"'
          '';
          # Keep project binaries independent of host GnuPG system policy.
          configureFlags = builtins.filter (flag: flag != "--sysconfdir=/etc") old.configureFlags;
        });

      # Bash can read startup files for a noninteractive shell with a socket on stdin.
      bashFor =
        pkgs:
        pkgs.runCommand "fiona-bash" { nativeBuildInputs = [ pkgs.makeBinaryWrapper ]; } ''
          mkdir -p "$out/bin"
          makeBinaryWrapper ${pkgs.bash}/bin/bash "$out/bin/bash" --add-flags "--noprofile --norc"
          makeBinaryWrapper ${pkgs.bash}/bin/bash "$out/bin/sh" --add-flags "--noprofile --norc --posix"
        '';

      opsTools = pkgs: [
        pkgs.cf
        (gnupgFor pkgs)
        (if pkgs.stdenv.hostPlatform.isDarwin then pkgs.pinentry_mac else pkgs.pinentry-curses)
        pkgs.yubikey-manager
        pkgs.openssh
        pkgs.git
        (bashFor pkgs)
        pkgs.coreutils
        pkgs.gnugrep
        pkgs.gnused
        pkgs.gnutar
        pkgs.gawk
        pkgs.findutils
        pkgs.diffutils
        pkgs.perl
        pkgs.curl
        pkgs.cacert
        pkgs.python3
        pkgs.bind.dnsutils
      ];

      # Commands docs/adding-a-post.md and docs/architecture.md run.
      authoringTools = pkgs: [
        pkgs.imagemagick
        # cwebp, gif2webp and webpmux.
        pkgs.libwebp
        pkgs.exiftool
        pkgs.gifsicle
        pkgs.ripgrep
      ];

      # nixpkgs' marksman runs on a .NET runtime that propagates a Darwin
      # sandbox profile into the shell derivation, which Nix rejects unless
      # sandbox is "relaxed". The upstream release binary has no such profile;
      # the version and hash match dotden's nix/zed/project-tools.nix.
      marksmanFor =
        pkgs:
        if pkgs.stdenv.hostPlatform.isDarwin then
          pkgs.stdenvNoCC.mkDerivation rec {
            pname = "marksman";
            version = "2026-02-08";
            # A fixed-output path depends only on its name and hash; the
            # version in the name makes a bump fetch the new asset.
            src = pkgs.fetchurl {
              name = "marksman-macos-${version}";
              url = "https://github.com/artempyanykh/marksman/releases/download/${version}/marksman-macos";
              hash = "sha256-aoAcF7WsDbppeHxSgrOzvUFuZsliU/rgmNMRxrvRgzs=";
            };
            dontUnpack = true;
            installPhase = ''
              runHook preInstall
              install -D -m 755 "$src" "$out/bin/marksman"
              runHook postInstall
            '';
            meta.platforms = [ "aarch64-darwin" ];
          }
        else
          pkgs.marksman;

      # The executables dotden's Zed settings launch for this repository's
      # languages. Zed resolves them from the shell it is launched in.
      languageServers = pkgs: [
        pkgs.vtsls
        # vscode-eslint, -css and -json-language-server.
        pkgs.vscode-langservers-extracted
        pkgs.tailwindcss-language-server
        pkgs.package-version-server
        pkgs.yaml-language-server
        (marksmanFor pkgs)
        pkgs.bash-language-server
        # bash-language-server runs it for diagnostics.
        pkgs.shellcheck
        pkgs.taplo
        pkgs.nixd
      ];

      nixTools = pkgs: [
        pkgs.nixfmt
        pkgs.deadnix
        pkgs.statix
      ];

      pqcOpenpgpFor =
        pkgs:
        pkgs.rustPlatform.buildRustPackage {
          pname = "pqc-openpgp";
          version = "0.1.0";
          src = ./tools/pqc-openpgp;
          cargoLock.lockFile = ./tools/pqc-openpgp/Cargo.lock;
          # The ossl bindings run bindgen, which needs libclang.
          nativeBuildInputs = [
            pkgs.pkg-config
            pkgs.rustPlatform.bindgenHook
          ];
          # sqlite: sequoia-sop links Sequoia's cert store.
          buildInputs = [
            pkgs.openssl
            pkgs.sqlite
          ];
          env.OPENSSL_NO_VENDOR = "1";
          # The build directory is random on Darwin; keep it out of the binary.
          preBuild = ''
            export RUSTFLAGS="''${RUSTFLAGS:-} --remap-path-prefix=$NIX_BUILD_TOP=/build"
          '';
        };

      # pqc-openpgp also installs the two independent SOP verifiers from its
      # Cargo.lock: rsopv (rPGP over RustCrypto, verification subset only)
      # and sqop (Sequoia over OpenSSL).
      pqcTools = pkgs: [
        (pqcOpenpgpFor pkgs)
        pkgs.cargo
        pkgs.rustc
        pkgs.rustfmt
        pkgs.clippy
        pkgs.rust-analyzer
        pkgs.pkg-config
        pkgs.rustPlatform.bindgenHook
        pkgs.openssl
        pkgs.sqlite
        pkgs.jq
        # Drives the ceremony's password prompts in the integration test.
        pkgs.expect
      ];

      browserFor =
        pkgs:
        let
          inherit (pkgs.stdenv.hostPlatform) system isDarwin;
          version = "159.0.8154.6";
          platform = if isDarwin then "mac-arm64" else "linux64";
          hash =
            {
              aarch64-darwin = "sha256-sI576vAqGeLuXtaVX5w4U6uRds1btXuoevu4Lp+BzCk=";
              x86_64-linux = "sha256-d6ZEL9PIrNO++eEGf8JvXvRkJ30i8OjLWNw+QHej5Fg=";
            }
            .${system};
          src = pkgs.fetchurl {
            url = "https://cdn.playwright.dev/builds/cft/${version}/${platform}/chrome-headless-shell-${platform}.zip";
            inherit hash;
          };
          unpacked = pkgs.runCommand "chromium-headless-shell-${version}" { } ''
            mkdir "$out"
            ${pkgs.unzip}/bin/unzip -q ${src} -d "$out"
          '';
          shell =
            if isDarwin then
              unpacked
            else
              pkgs.playwright-driver.components.chromium-headless-shell.overrideAttrs {
                src = unpacked;
              };
        in
        pkgs.linkFarm "fiona-playwright-browsers" {
          chromium_headless_shell-1255 = shell;
        };

      projectTools =
        pkgs:
        gateTools pkgs
        ++ opsTools pkgs
        ++ authoringTools pkgs
        ++ pqcTools pkgs
        ++ [
          pkgs.stdenv.cc
          pkgs.gnumake
          pkgs.file
          pkgs.which
          pkgs.unzip
          pkgs.taplo
        ];

      withoutTests = drv: drv.overrideAttrs { doCheck = false; };

      # `quality` matches `just ci-quality`. `gateTools` also carries the
      # workflow-policy programs, so the source job must not reuse it.
      runnerFor =
        pkgs:
        { mode }:
        let
          core = [
            (bashFor pkgs)
            pkgs.coreutils
            pkgs.gnugrep
            pkgs.gnused
            pkgs.findutils
          ];
          bun = [
            (bunFor pkgs)
            pkgs.nodejs
          ];
          # `checks` runs both test suites; the runners carry the same
          # sources without them, so a fresh deploy build compiles only.
          crypto = [
            (withoutTests (gnupgFor pkgs))
            (withoutTests (pqcOpenpgpFor pkgs))
          ];
          tools = {
            development = projectTools pkgs ++ languageServers pkgs ++ nixTools pkgs;
            quality =
              bun
              ++ core
              ++ [
                pkgs.just
                pkgs.git
                pkgs.typos
                pkgs.renovate
                pkgs.semgrep
                pkgs.osv-scanner
                pkgs.gitleaks
                pkgs.editorconfig-checker
                pkgs.taplo
              ];
            browser =
              bun
              ++ core
              ++ crypto
              ++ [
                pkgs.just
                pkgs.git
                pkgs.curl
                pkgs.openssl
                pkgs.gawk
                pkgs.jq
                pkgs.diffutils
                pkgs.expect
                # shasum, which the reader-step fixtures run as published.
                pkgs.perl
              ];
            release =
              bun
              ++ core
              ++ crypto
              ++ [
                pkgs.git
                pkgs.curl
                pkgs.gnutar
              ];
            deploy =
              bun
              ++ core
              ++ [
                pkgs.git
                pkgs.gnutar
              ];
            policy = core ++ [
              pkgs.just
              pkgs.git
              pkgs.actionlint
              pkgs.pinact
              pkgs.zizmor
              pkgs.act
              pkgs.shellcheck
              pkgs.docker-client
            ];
            renovate = core ++ [
              pkgs.git
              pkgs.renovate
            ];
          };
          modeTools = tools.${mode} or (throw "flake.nix: unknown runner mode ${mode}");
          callsGnupg = mode == "development" || mode == "browser" || mode == "release";
          prelude =
            if mode == "development" then
              ''
                export FIONA_GNUPG=1
                export FIONA_PINENTRY=${
                  if pkgs.stdenv.hostPlatform.isDarwin then
                    "${pkgs.pinentry_mac}/bin/pinentry-mac"
                  else
                    "${pkgs.pinentry-curses}/bin/pinentry"
                }
                export FIONA_CARGO_VENDOR=${
                  pkgs.rustPlatform.importCargoLock { lockFile = ./tools/pqc-openpgp/Cargo.lock; }
                }
                export PLAYWRIGHT_BROWSERS_PATH=${browserFor pkgs}
                export GIT_SSH=${pkgs.openssh}/bin/ssh
                # GIT_SSH_COMMAND outranks every core.sshCommand, which any
                # checkout config can set and which itself outranks GIT_SSH,
                # so GIT_SSH alone does not pin git's ssh client.
                export GIT_SSH_COMMAND=${pkgs.openssh}/bin/ssh
              ''
            else if mode == "browser" then
              ''
                export FIONA_GNUPG=1
                export PLAYWRIGHT_BROWSERS_PATH=${browserFor pkgs}
                unset FIONA_PINENTRY FIONA_CARGO_VENDOR GIT_SSH GIT_SSH_COMMAND
              ''
            else if callsGnupg then
              ''
                export FIONA_GNUPG=1
                unset FIONA_PINENTRY FIONA_CARGO_VENDOR PLAYWRIGHT_BROWSERS_PATH GIT_SSH GIT_SSH_COMMAND
              ''
            else
              "unset FIONA_GNUPG FIONA_PINENTRY FIONA_CARGO_VENDOR PLAYWRIGHT_BROWSERS_PATH GIT_SSH GIT_SSH_COMMAND";
        in
        pkgs.writeTextFile {
          name = "fiona-run";
          destination = "/bin/fiona-run";
          executable = true;
          meta.mainProgram = "fiona-run";
          text = ''
            #!${pkgs.bash}/bin/bash -p
            set -euo pipefail
            export PATH=${pkgs.lib.makeBinPath modeTools}
            export SSL_CERT_FILE=${pkgs.cacert}/etc/ssl/certs/ca-bundle.crt
            ${prelude}
            ${builtins.readFile ./scripts/project-environment.sh}
          '';
        };

      shellFor =
        pkgs:
        pkgs.mkShell {
          packages =
            projectTools pkgs
            ++ languageServers pkgs
            ++ nixTools pkgs
            ++ [ (runnerFor pkgs { mode = "development"; }) ];
          PLAYWRIGHT_BROWSERS_PATH = browserFor pkgs;
          OPENSSL_NO_VENDOR = "1";
        };
    in
    {
      devShells = forEachSystem (pkgs: rec {
        default = shellFor pkgs;
        agent = default;
      });

      packages = forEachSystem (pkgs: {
        bun = bunFor pkgs;
        quality-runner = runnerFor pkgs { mode = "quality"; };
        browser-runner = runnerFor pkgs { mode = "browser"; };
        release-runner = runnerFor pkgs { mode = "release"; };
        deploy-runner = runnerFor pkgs { mode = "deploy"; };
        policy-runner = runnerFor pkgs { mode = "policy"; };
        renovate-runner = runnerFor pkgs { mode = "renovate"; };
        pqc-openpgp = pqcOpenpgpFor pkgs;
        gnupg = gnupgFor pkgs;
      });

      # Building pqc-interop runs `cargo test`: the RFC 9980 interop suite
      # drives rPGP and Sequoia through the `sop` library interface with
      # TEST-ONLY keys generated in the sandbox, no network and no YubiKey.
      # Building gnupg runs upstream's suite against the pinned 2.5.24.
      checks = forEachSystem (pkgs: {
        pqc-interop = pqcOpenpgpFor pkgs;
        gnupg = gnupgFor pkgs;
      });

      formatter = forEachSystem (pkgs: pkgs.nixfmt);
    };
}
