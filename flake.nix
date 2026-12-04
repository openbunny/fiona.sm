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

      # mise.toml and mise.lock stay the version authority for CI's gate
      # tools. This revision matches them for bun, just, typos, gitleaks,
      # lychee, actionlint and editorconfig-checker; semgrep, renovate,
      # osv-scanner, pinact, zizmor and act trail or lead by a patch or minor.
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
        # Installs the exact mise.lock pins and regenerates .mise/locks/.
        pkgs.mise
        # `act -n` in `just actions-events` needs a Docker daemon; colima
        # runs one in a Linux VM (`colima start`, `colima stop`).
        pkgs.colima
        pkgs.docker-client
      ];

      # Cloudflare's CLI for zone, bot and certificate settings, which
      # wrangler and cloudflared do not cover (docs/cloudflare-todo.md).
      opsTools = pkgs: [ pkgs.cf ];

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

      shellFor =
        pkgs:
        pkgs.mkShell {
          packages =
            gateTools pkgs
            ++ opsTools pkgs
            ++ authoringTools pkgs
            ++ pqcTools pkgs
            ++ languageServers pkgs
            ++ nixTools pkgs;
          # mise.toml's [env]: browsers live under node_modules, not a
          # machine-wide cache.
          PLAYWRIGHT_BROWSERS_PATH = "0";
          OPENSSL_NO_VENDOR = "1";
        };
    in
    {
      devShells = forEachSystem (pkgs: rec {
        default = shellFor pkgs;
        agent = default;
      });

      packages = forEachSystem (pkgs: {
        pqc-openpgp = pqcOpenpgpFor pkgs;
      });

      # Building the package runs `cargo test`: the RFC 9980 interop suite
      # drives rPGP and Sequoia through the `sop` library interface with
      # TEST-ONLY keys generated in the sandbox, no network and no YubiKey.
      checks = forEachSystem (pkgs: {
        pqc-interop = pqcOpenpgpFor pkgs;
      });

      formatter = forEachSystem (pkgs: pkgs.nixfmt);
    };
}
