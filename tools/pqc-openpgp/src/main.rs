use std::fs::{File, OpenOptions};
use std::io::{Read, Write};
use std::os::unix::fs::OpenOptionsExt;

use anyhow::{bail, Context, Result};
use clap::{ArgGroup, Args, Parser, Subcommand};
use pqc_openpgp::{generate_tsk, inspect_report, Profile};
use sequoia_openpgp::crypto::Password;
use sequoia_openpgp::serialize::SerializeInto;

const MAX_INPUT_BYTES: u64 = 1 << 20;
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
    #[command(about = "Print a public certificate's keys and algorithm IDs as JSON")]
    Inspect {
        #[arg(help = "Armored or binary public certificate")]
        cert: String,
    },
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

fn read_bounded(path: &str) -> Result<Vec<u8>> {
    let file = File::open(path).with_context(|| format!("opening {path}"))?;
    let mut bytes = Vec::new();
    file.take(MAX_INPUT_BYTES + 1).read_to_end(&mut bytes)?;
    if bytes.len() as u64 > MAX_INPUT_BYTES {
        bail!("{path} exceeds {MAX_INPUT_BYTES} bytes");
    }
    Ok(bytes)
}

fn read_password(path: &str) -> Result<Password> {
    let mut bytes = read_bounded(path)?;
    while bytes.last().is_some_and(|b| *b == b'\n' || *b == b'\r') {
        bytes.pop();
    }
    if bytes.len() < 16 {
        bail!("the key password must be at least 16 bytes");
    }
    if bytes.iter().all(u8::is_ascii_whitespace) {
        bail!("the key password must not be only whitespace");
    }
    Ok(Password::from(bytes))
}

fn create_new(path: &str, mode: u32) -> Result<File> {
    OpenOptions::new()
        .write(true)
        .create_new(true)
        .mode(mode)
        .open(path)
        .with_context(|| format!("creating {path} (it must not exist)"))
}

fn generate(args: GenerateArgs) -> Result<()> {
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
    let key_bytes = tsk.as_tsk().armored().to_vec()?;
    let cert_bytes = tsk.armored().to_vec()?;
    let mut key_file = create_new(&args.key_out, 0o600)?;
    let mut cert_file = match create_new(&args.cert_out, 0o644) {
        Ok(file) => file,
        Err(error) => {
            drop(key_file);
            let _ = std::fs::remove_file(&args.key_out);
            return Err(error);
        }
    };
    let written = key_file
        .write_all(&key_bytes)
        .and_then(|()| key_file.sync_all())
        .and_then(|()| cert_file.write_all(&cert_bytes))
        .and_then(|()| cert_file.sync_all());
    if let Err(error) = written {
        let _ = std::fs::remove_file(&args.key_out);
        let _ = std::fs::remove_file(&args.cert_out);
        return Err(error).context("writing the key and certificate; both were removed");
    }
    println!("{}", tsk.fingerprint().to_hex());
    Ok(())
}

fn inspect(path: &str) -> Result<()> {
    let report = inspect_report(&read_bounded(path)?)?;
    println!("{}", serde_json::to_string_pretty(&report)?);
    Ok(())
}

fn main() -> Result<()> {
    match Cli::parse().command {
        Command::Generate(args) => {
            args.check()?;
            generate(args)
        }
        Command::Inspect { cert } => inspect(&cert),
    }
}
