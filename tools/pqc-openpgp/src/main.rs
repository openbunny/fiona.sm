use std::fs::{File, OpenOptions};
use std::io::{ErrorKind, Read, Write};
use std::os::unix::fs::OpenOptionsExt;

use anyhow::{Context, Result, bail};
use clap::{ArgGroup, Args, Parser, Subcommand, ValueEnum};
use pqc_openpgp::{Profile, generate_tsk, inspect_report};
use sequoia_openpgp::cert::prelude::*;
use sequoia_openpgp::crypto::{Password, mem::Protected};
use sequoia_openpgp::serialize::SerializeInto;
use sequoia_openpgp::types::KeyFlags;

const MAX_INPUT_BYTES: usize = 1 << 20;

#[derive(Parser)]
#[command(
    version,
    about = "Generates and inspects RFC 9980 signing certificates; signing and verification are left to the SOP tools rsopv (verification only) and sqop"
)]
struct Cli {
    #[command(subcommand)]
    command: Command,
}

#[derive(Subcommand)]
enum Command {
    #[command(about = "Generate a signing-only v6 certificate and its secret key")]
    Generate(GenerateArgs),
    #[command(
        about = "Create a disposable certification-only classical fixture with daily and spare signing subkeys"
    )]
    ClassicalFixture {
        #[arg(long, value_enum)]
        curve: FixtureCurve,
        #[arg(long, value_enum)]
        version: FixtureVersion,
        #[arg(long)]
        key_out: String,
        #[arg(long)]
        cert_out: String,
    },
    #[command(about = "Print a public certificate's keys and algorithm IDs as JSON")]
    Inspect {
        #[arg(help = "Armored or binary public certificate")]
        cert: String,
        #[arg(long, help = "Evaluate certificate bindings at this Unix timestamp")]
        at: Option<u32>,
    },
}

#[derive(Clone, Copy, ValueEnum)]
enum FixtureCurve {
    P521,
    P384,
}

#[derive(Clone, Copy, ValueEnum)]
enum FixtureVersion {
    V4,
    V6,
}

fn classical_fixture(
    curve: FixtureCurve,
    version: FixtureVersion,
    key: &str,
    cert: &str,
) -> Result<()> {
    let curve = match curve {
        FixtureCurve::P521 => CipherSuite::P521,
        FixtureCurve::P384 => CipherSuite::P384,
    };
    let version = match version {
        FixtureVersion::V4 => sequoia_openpgp::Profile::RFC4880,
        FixtureVersion::V6 => sequoia_openpgp::Profile::RFC9580,
    };
    let (tsk, _) = CertBuilder::new()
        .set_cipher_suite(curve)
        .set_profile(version)?
        .set_creation_time(std::time::SystemTime::now() - std::time::Duration::from_secs(60))
        .add_userid("TEST-ONLY classical <mail@fiona.sm>")
        .set_primary_key_flags(KeyFlags::empty().set_certification())
        .add_signing_subkey()
        .add_signing_subkey()
        .generate()?;
    write_key_pair(&tsk, key, cert)
}

#[derive(Args)]
#[command(group(ArgGroup::new("protection").required(true).args(["password_file", "test_only"])))]
struct GenerateArgs {
    #[arg(long, value_enum)]
    profile: Profile,
    #[arg(long)]
    userid: String,
    #[arg(
        long,
        help = "Secret key output; created with mode 0600 and never overwritten"
    )]
    key_out: String,
    #[arg(long, help = "Public certificate output; never overwritten")]
    cert_out: String,
    #[arg(
        long,
        help = "File holding the key password (at least 16 bytes); /dev/fd/N keeps it out of argv"
    )]
    password_file: Option<String>,
    #[arg(
        long,
        help = "Write an unencrypted fixture key; the user ID must contain TEST-ONLY"
    )]
    test_only: bool,
    #[arg(long, default_value_t = 730, value_parser = clap::value_parser!(u64).range(1..=3660))]
    validity_days: u64,
}

impl GenerateArgs {
    fn check(&self) -> Result<()> {
        if self.test_only && !self.userid.contains("TEST-ONLY") {
            bail!("a --test-only key's user ID must contain TEST-ONLY");
        }
        if !self.test_only && self.userid.contains("TEST-ONLY") {
            bail!("an encrypted key's user ID must not contain TEST-ONLY");
        }
        Ok(())
    }
}

fn fill(path: &str, buf: &mut [u8]) -> Result<usize> {
    let mut file = File::open(path).with_context(|| format!("opening {path}"))?;
    let mut len = 0;
    while len < buf.len() {
        match file.read(&mut buf[len..]) {
            Ok(0) => return Ok(len),
            Ok(n) => len += n,
            Err(error) if error.kind() == ErrorKind::Interrupted => {}
            Err(error) => return Err(error).with_context(|| format!("reading {path}")),
        }
    }
    bail!("{path} exceeds {MAX_INPUT_BYTES} bytes")
}

fn read_bounded(path: &str) -> Result<Vec<u8>> {
    let mut bytes = vec![0; MAX_INPUT_BYTES + 1];
    let len = fill(path, &mut bytes)?;
    bytes.truncate(len);
    Ok(bytes)
}

fn read_password(path: &str) -> Result<Password> {
    let mut buf = Protected::new(MAX_INPUT_BYTES + 1);
    let len = fill(path, &mut buf)?;
    let end = buf[..len]
        .iter()
        .rposition(|b| !matches!(b, b'\n' | b'\r'))
        .map_or(0, |i| i + 1);
    let password = &buf[..end];
    if password.len() < 16 {
        bail!("the key password must be at least 16 bytes");
    }
    if password.iter().all(u8::is_ascii_whitespace) {
        bail!("the key password must not be only whitespace");
    }
    Ok(Password::from(password))
}

fn create_new(path: &str, mode: u32) -> Result<File> {
    OpenOptions::new()
        .write(true)
        .create_new(true)
        .mode(mode)
        .open(path)
        .with_context(|| format!("creating {path} (it must not exist)"))
}

fn generate(args: &GenerateArgs) -> Result<()> {
    let password = args
        .password_file
        .as_deref()
        .map(read_password)
        .transpose()?;
    let tsk = generate_tsk(
        args.profile,
        &args.userid,
        args.validity_days,
        password.as_ref(),
    )?;
    write_key_pair(&tsk, &args.key_out, &args.cert_out)
}

fn write_key_pair(tsk: &Cert, key_out: &str, cert_out: &str) -> Result<()> {
    let key_bytes = tsk.as_tsk().armored().to_vec()?;
    let cert_bytes = tsk.armored().to_vec()?;
    let mut key_file = create_new(key_out, 0o600)?;
    let mut cert_file = match create_new(cert_out, 0o644) {
        Ok(file) => file,
        Err(error) => {
            drop(key_file);
            return Err(remove_partial(error, &[key_out]));
        }
    };
    key_file
        .write_all(&key_bytes)
        .and_then(|()| key_file.sync_all())
        .and_then(|()| cert_file.write_all(&cert_bytes))
        .and_then(|()| cert_file.sync_all())
        .context("writing the key and certificate")
        .map_err(|error| remove_partial(error, &[key_out, cert_out]))?;
    println!("{}", tsk.fingerprint().to_hex());
    Ok(())
}

fn remove_partial(error: anyhow::Error, paths: &[&str]) -> anyhow::Error {
    paths
        .iter()
        .fold(error, |error, path| match std::fs::remove_file(path) {
            Ok(()) => error,
            Err(cleanup) => error.context(format!(
                "{path} is a partial output that could not be removed and must be deleted by hand: {cleanup}"
            )),
        })
}

fn inspect(path: &str, at: Option<u32>) -> Result<()> {
    let at = at.map(|s| std::time::UNIX_EPOCH + std::time::Duration::from_secs(u64::from(s)));
    let report = inspect_report(&read_bounded(path)?, at)?;
    println!("{}", serde_json::to_string_pretty(&report)?);
    Ok(())
}

fn main() -> Result<()> {
    match Cli::parse().command {
        Command::Generate(args) => {
            args.check()?;
            generate(&args)
        }
        Command::ClassicalFixture {
            curve,
            version,
            key_out,
            cert_out,
        } => classical_fixture(curve, version, &key_out, &cert_out),
        Command::Inspect { cert, at } => inspect(&cert, at),
    }
}
