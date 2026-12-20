#![expect(
    clippy::expect_used,
    reason = "an integration test reports a failed precondition by panicking"
)]

use std::fs;
use std::os::unix::fs::PermissionsExt;
use std::path::Path;
use std::process::{Command, Output};

use tempfile::TempDir;

fn tool() -> Command {
    Command::new(env!("CARGO_BIN_EXE_pqc-openpgp"))
}

fn scratch() -> TempDir {
    tempfile::Builder::new()
        .prefix("pqc-openpgp-cli-")
        .tempdir()
        .expect("scratch dir")
}

fn generate(dir: &Path, userid: &str, extra: &[&str]) -> Output {
    tool()
        .args(["generate", "--profile", "mldsa87-ed448", "--userid", userid])
        .arg("--key-out")
        .arg(dir.join("k.key"))
        .arg("--cert-out")
        .arg(dir.join("k.asc"))
        .args(extra)
        .output()
        .expect("run pqc-openpgp")
}

#[test]
fn refuses_unencrypted_keys_without_test_only() {
    let tmp = scratch();
    let dir = tmp.path();
    assert!(
        !generate(dir, "production <p@invalid>", &["--test-only"])
            .status
            .success()
    );
    assert!(!dir.join("k.key").exists());
}

#[test]
fn writes_owner_only_keys_and_never_overwrites() {
    let tmp = scratch();
    let dir = tmp.path();
    assert!(
        generate(dir, "TEST-ONLY a <t@invalid>", &["--test-only"])
            .status
            .success()
    );
    let mode = fs::metadata(dir.join("k.key"))
        .expect("key")
        .permissions()
        .mode()
        & 0o777;
    assert_eq!(mode, 0o600);
    assert!(
        !generate(dir, "TEST-ONLY b <t@invalid>", &["--test-only"])
            .status
            .success()
    );
}

#[test]
fn leaves_no_orphan_key_when_the_certificate_path_exists() {
    let tmp = scratch();
    let dir = tmp.path();
    fs::write(dir.join("k.asc"), b"occupied").expect("occupy");
    assert!(
        !generate(dir, "TEST-ONLY c <t@invalid>", &["--test-only"])
            .status
            .success()
    );
    assert!(!dir.join("k.key").exists());
}

#[test]
fn refuses_weak_passwords() {
    let tmp = scratch();
    let dir = tmp.path();
    for weak in ["short", "                    "] {
        fs::write(dir.join("pw"), weak).expect("password file");
        let password = dir.join("pw");
        let out = generate(
            dir,
            "fixture <t@invalid>",
            &["--password-file", password.to_str().expect("utf-8")],
        );
        assert!(!out.status.success(), "accepted {weak:?}");
    }
}

#[test]
fn refuses_profiles_outside_the_policy() {
    let tmp = scratch();
    let dir = tmp.path();
    for profile in ["mldsa65-ed25519", "slhdsa-shake128s", "slhdsa-shake128f"] {
        let out = tool()
            .args(["generate", "--profile", profile, "--test-only"])
            .args(["--userid", "TEST-ONLY e <t@invalid>"])
            .arg("--key-out")
            .arg(dir.join("k.key"))
            .arg("--cert-out")
            .arg(dir.join("k.asc"))
            .output()
            .expect("run pqc-openpgp");
        assert!(!out.status.success(), "generated {profile}");
        assert!(!dir.join("k.key").exists());
    }
}

#[test]
fn inspect_refuses_secret_keys_and_reports_public_ones() {
    let tmp = scratch();
    let dir = tmp.path();
    assert!(
        generate(dir, "TEST-ONLY d <t@invalid>", &["--test-only"])
            .status
            .success()
    );
    assert!(
        !tool()
            .arg("inspect")
            .arg(dir.join("k.key"))
            .output()
            .expect("run")
            .status
            .success()
    );
    let out = tool()
        .arg("inspect")
        .arg(dir.join("k.asc"))
        .output()
        .expect("run");
    assert!(out.status.success());
    let report: serde_json::Value = serde_json::from_slice(&out.stdout).expect("json");
    assert_eq!(report["keys"][0]["algorithmId"], 31);
    assert_eq!(report["keys"][0]["encryption"], false);
}

#[test]
fn rsopv_verifies_only_and_sqop_runs_on_openssl() {
    let sign = Command::new(env!("CARGO_BIN_EXE_rsopv"))
        .arg("sign")
        .output()
        .expect("run rsopv");
    assert!(!sign.status.success());
    assert_eq!(sign.stdout, b"");
    let refused = String::from_utf8_lossy(&sign.stderr);
    assert!(
        refused.contains("unrecognized subcommand 'sign'"),
        "rsopv offered a sign command: {refused}"
    );
    let version = Command::new(env!("CARGO_BIN_EXE_sqop"))
        .args(["version", "--extended"])
        .output()
        .expect("run sqop");
    let extended = String::from_utf8(version.stdout).expect("utf-8");
    assert!(extended.lines().any(|line| line.starts_with("OpenSSL 3.")));
}
