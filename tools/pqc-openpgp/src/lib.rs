use std::io::Write;
use std::time::{Duration, SystemTime};

use anyhow::{bail, Context, Result};
use clap::ValueEnum;
use openpgp::cert::prelude::*;
use openpgp::crypto::{mpi::PublicKey, Password, S2K};
use openpgp::packet::key::{Key6, PrimaryRole, SecretParts};
use openpgp::packet::signature::SignatureBuilder;
use openpgp::packet::{Key, UserID};
use openpgp::parse::Parse;
use openpgp::policy::StandardPolicy;
use openpgp::types::{
    AEADAlgorithm, KeyFlags, RevocationStatus, SignatureType, SymmetricAlgorithm,
};
use openpgp::Packet;
use sequoia_openpgp as openpgp;

#[derive(Clone, Copy, Debug, ValueEnum)]
pub enum Profile {
    #[value(name = "mldsa65-ed25519", help = "RFC 9980 algorithm 30")]
    MlDsa65Ed25519,
    #[value(name = "mldsa87-ed448", help = "RFC 9980 algorithm 31")]
    MlDsa87Ed448,
    #[value(name = "slhdsa-shake256s", help = "RFC 9980 algorithm 34")]
    SlhDsaShake256s,
    #[value(name = "slhdsa-shake128s", help = "RFC 9980 algorithm 32")]
    SlhDsaShake128s,
    #[value(name = "slhdsa-shake128f", help = "RFC 9980 algorithm 33")]
    SlhDsaShake128f,
}

impl Profile {
    pub const ALL: [Profile; 5] = [
        Profile::MlDsa65Ed25519,
        Profile::MlDsa87Ed448,
        Profile::SlhDsaShake128s,
        Profile::SlhDsaShake128f,
        Profile::SlhDsaShake256s,
    ];

    pub fn algorithm_id(self) -> u8 {
        match self {
            Profile::MlDsa65Ed25519 => 30,
            Profile::MlDsa87Ed448 => 31,
            Profile::SlhDsaShake128s => 32,
            Profile::SlhDsaShake128f => 33,
            Profile::SlhDsaShake256s => 34,
        }
    }

    fn primary(self) -> Result<Key6<SecretParts, PrimaryRole>> {
        Ok(match self {
            Profile::MlDsa65Ed25519 => Key6::generate_mldsa65_ed25519()?,
            Profile::MlDsa87Ed448 => Key6::generate_mldsa87_ed448()?,
            Profile::SlhDsaShake256s => Key6::generate_slhdsa256s()?,
            Profile::SlhDsaShake128s => Key6::generate_slhdsa128s()?,
            Profile::SlhDsaShake128f => Key6::generate_slhdsa128f()?,
        })
    }
}

pub fn generate_tsk(
    profile: Profile,
    userid: &str,
    validity_days: u64,
    password: Option<&Password>,
) -> Result<Cert> {
    let created = SystemTime::now() - Duration::from_secs(60);
    let mut primary = profile.primary()?;
    primary.set_creation_time(created)?;
    let mut primary: Key<SecretParts, PrimaryRole> = primary.into();
    let mut signer = primary.clone().into_keypair()?;

    let validity = Duration::from_secs(validity_days * 86_400);
    let direct = SignatureBuilder::new(SignatureType::DirectKey)
        .set_signature_creation_time(created)?
        .set_key_flags(KeyFlags::empty().set_signing().set_certification())?
        .set_key_validity_period(validity)?
        .sign_direct_key(&mut signer, primary.parts_as_public())?;

    let userid = UserID::from(userid);
    let binding = SignatureBuilder::new(SignatureType::PositiveCertification)
        .set_signature_creation_time(created)?
        .set_key_flags(KeyFlags::empty().set_signing().set_certification())?
        .set_key_validity_period(validity)?
        .set_primary_userid(true)?
        .sign_userid_binding(&mut signer, primary.parts_as_public(), &userid)?;

    if let Some(password) = password {
        primary = protect(primary, password)?;
    }
    let packets: Vec<Packet> = vec![
        Packet::from(primary),
        direct.into(),
        userid.into(),
        binding.into(),
    ];
    let tsk = Cert::from_packets(packets.into_iter())?;
    tsk.with_policy(&StandardPolicy::new(), None)
        .context("the generated certificate fails Sequoia's standard policy")?;
    Ok(tsk)
}

fn protect(
    key: Key<SecretParts, PrimaryRole>,
    password: &Password,
) -> Result<Key<SecretParts, PrimaryRole>> {
    let (public, mut secret) = key.take_secret();
    secret.encrypt_in_place_with(
        &public,
        S2K::argon2(1, 4, 21)?,
        SymmetricAlgorithm::AES256,
        Some(AEADAlgorithm::OCB),
        password,
    )?;
    Ok(public.add_secret(secret).0)
}

fn algorithm_name(id: u8) -> &'static str {
    match id {
        27 => "Ed25519",
        28 => "Ed448",
        30 => "ML-DSA-65+Ed25519",
        31 => "ML-DSA-87+Ed448",
        32 => "SLH-DSA-SHAKE-128s",
        33 => "SLH-DSA-SHAKE-128f",
        34 => "SLH-DSA-SHAKE-256s",
        35 => "ML-KEM-768+X25519",
        36 => "ML-KEM-1024+X448",
        _ => "other",
    }
}

pub fn inspect_report(bytes: &[u8]) -> Result<serde_json::Value> {
    inspect_report_at(bytes, None)
}

pub fn inspect_report_at(bytes: &[u8], at: Option<SystemTime>) -> Result<serde_json::Value> {
    let cert = Cert::from_bytes(bytes).context("parsing the certificate")?;
    if cert.is_tsk() {
        bail!("the input contains secret key material; inspect accepts public certificates only");
    }
    let mut sha256 = openpgp::types::HashAlgorithm::SHA256
        .context()?
        .for_digest();
    sha256.write_all(bytes)?;
    let digest = sha256.into_digest()?;
    let policy = StandardPolicy::new();
    let valid = cert
        .with_policy(&policy, at)
        .context("certificate fails the standard policy")?;
    let mut keys = Vec::new();
    for ka in valid.keys() {
        let id: u8 = ka.key().pk_algo().into();
        let flags = ka.key_flags().unwrap_or_else(KeyFlags::empty);
        let expires = match ka.key_expiration_time() {
            Some(t) => Some(openpgp::types::Timestamp::try_from(t)?.to_string()),
            None => None,
        };
        let curve = match ka.key().mpis() {
            PublicKey::ECDSA { curve, .. }
            | PublicKey::EdDSA { curve, .. }
            | PublicKey::ECDH { curve, .. } => Some(curve),
            _ => None,
        };
        let binding = ka.binding_signature();
        let revocation = match ka.revocation_status() {
            RevocationStatus::NotAsFarAsWeKnow => "none",
            RevocationStatus::Revoked(_) => "revoked",
            RevocationStatus::CouldBe(_) => "possible",
        };
        keys.push(serde_json::json!({
            "curveOid": curve.map(|c| openpgp::fmt::hex::encode(c.oid())),
            "curve": curve.map(ToString::to_string),
            "alive": ka.alive().is_ok(),
            "revocation": revocation,
            "bindingHash": u8::from(binding.hash_algo()),
            "backSignatureHashes": binding.embedded_signatures().map(|s| u8::from(s.hash_algo())).collect::<Vec<_>>(),
            "fingerprint": ka.key().fingerprint().to_hex(),
            "version": ka.key().version(),
            "algorithmId": id,
            "algorithm": algorithm_name(id),
            "primary": ka.primary(),
            "signing": flags.for_signing(),
            "certification": flags.for_certification(),
            "encryption": flags.for_transport_encryption() || flags.for_storage_encryption(),
            "created": openpgp::types::Timestamp::try_from(ka.key().creation_time())?.to_string(),
            "expires": expires,
        }));
    }
    let userids: Vec<String> = valid
        .userids()
        .filter(|uid| matches!(uid.revocation_status(), RevocationStatus::NotAsFarAsWeKnow))
        .map(|u| String::from_utf8_lossy(u.userid().value()).into_owned())
        .collect();
    Ok(serde_json::json!({
        "fingerprint": cert.fingerprint().to_hex(),
        "version": cert.primary_key().key().version(),
        "certificateSha256": openpgp::fmt::hex::encode(digest),
        "packetKeyCount": cert.keys().count(),
        "unknownComponentCount": cert.unknowns().count(),
        "uidBindingHashes": valid.userids().filter(|uid| matches!(uid.revocation_status(), RevocationStatus::NotAsFarAsWeKnow))
            .map(|uid| u8::from(uid.binding_signature().hash_algo())).collect::<Vec<_>>(),
        "userIds": userids,
        "keys": keys,
    }))
}
