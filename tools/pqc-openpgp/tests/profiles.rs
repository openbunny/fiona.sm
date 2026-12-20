#![expect(
    clippy::expect_used,
    reason = "an integration test reports a failed precondition by panicking"
)]

use std::io::Cursor;

use anyhow::Result;
use pqc_openpgp::inspect_report;
use rpgpie_sop::RPGSOP;
use sequoia_openpgp as openpgp;
use sequoia_sop::SQOP;
use sop::{Load, SOP, Save};

use openpgp::cert::prelude::*;
use openpgp::parse::Parse;
use openpgp::serialize::SerializeInto;
use openpgp::types::{HashAlgorithm, KeyFlags};
use openpgp::{Packet, PacketPile, Profile};

const MESSAGE: &[u8] = b"TEST-ONLY correspondence";

#[test]
fn sequoia_default_classical_signatures_identify_the_certified_signing_subkey() -> Result<()> {
    for profile in [Profile::RFC9580, Profile::RFC4880] {
        for (suite, curve_oid, sequoia_default_hashes) in [
            (
                CipherSuite::P521,
                "2B81040023",
                &[HashAlgorithm::SHA512][..],
            ),
            (
                CipherSuite::P384,
                "2B81040022",
                &[HashAlgorithm::SHA384, HashAlgorithm::SHA512][..],
            ),
        ] {
            let (cert, _) = CertBuilder::new()
                .set_profile(profile)?
                .set_cipher_suite(suite)
                .add_userid("TEST-ONLY classical <fixture@invalid>")
                .set_primary_key_flags(KeyFlags::empty().set_certification())
                .add_signing_subkey()
                .generate()?;
            let sop = SQOP::default();
            let public = cert.to_vec()?;
            let report = inspect_report(&public, None)?;
            let primary = &report["keys"][0];
            let subkey = &report["keys"][1];
            assert_eq!(primary["curveOid"], curve_oid);
            assert_eq!(subkey["curveOid"], curve_oid);
            assert_eq!(primary["signing"], false);
            assert_eq!(subkey["signing"], true);
            let public = <SQOP as SOP>::Certs::from_bytes(&sop, &public)?;
            let private = <SQOP as SOP>::Keys::from_bytes(&sop, &cert.as_tsk().to_vec()?)?;
            let (_, signature) = sop
                .sign()?
                .keys(&private)?
                .data(&mut Cursor::new(MESSAGE))?;
            let mut raw = Vec::new();
            signature.to_writer(false, &mut raw)?;
            let packets = PacketPile::from_bytes(&raw)?;
            let parsed = packets.children().collect::<Vec<_>>();
            let [Packet::Signature(signature_packet)] = parsed.as_slice() else {
                anyhow::bail!("expected a single signature");
            };
            assert!(
                sequoia_default_hashes.contains(&signature_packet.hash_algo()),
                "Sequoia's default signing hash is {:?}; this checks Sequoia's own choice, not the SHA-512 rule the site enforces",
                signature_packet.hash_algo()
            );
            let verified = sop
                .verify()?
                .certs(&public)?
                .signatures(&signature)?
                .data(&mut Cursor::new(MESSAGE))?;
            assert_eq!(verified.len(), 1);
            assert_eq!(subkey["fingerprint"], verified[0].signing_key_fingerprint());
        }
    }
    Ok(())
}

fn encrypt<'s, S: SOP<'s>>(sop: &'s S, cert: &[u8]) -> Result<Vec<u8>> {
    let cert = S::Certs::from_bytes(sop, cert)?;
    let mut ciphertext = Vec::new();
    sop.encrypt()?
        .with_certs(&cert)?
        .no_armor()
        .plaintext(&mut Cursor::new(MESSAGE))?
        .to_writer(&mut ciphertext)?;
    Ok(ciphertext)
}

fn decrypt<'s, S: SOP<'s>>(sop: &'s S, key: &[u8], ciphertext: &[u8]) -> Result<Vec<u8>> {
    let key = S::Keys::from_bytes(sop, key)?;
    let mut plaintext = Vec::new();
    sop.decrypt()?
        .with_keys(&key)?
        .ciphertext(&mut Cursor::new(ciphertext))?
        .to_writer(&mut plaintext)?;
    Ok(plaintext)
}

#[test]
fn hybrid_mail_uses_one_bound_recipient_and_decrypts_across_backends() -> Result<()> {
    for (suite, algorithm) in [
        (CipherSuite::MLDSA87_Ed448, 36),
        (CipherSuite::MLDSA65_Ed25519, 35),
    ] {
        let (cert, _) = CertBuilder::new()
            .set_profile(Profile::RFC9580)?
            .set_cipher_suite(suite)
            .add_userid("TEST-ONLY mail <fixture@invalid>")
            .add_transport_encryption_subkey()
            .generate()?;
        let public = cert.to_vec()?;
        let secret = cert.as_tsk().to_vec()?;
        let report = inspect_report(&public, None)?;
        let subkey = &report["keys"][1];
        assert_eq!(subkey["algorithmId"], algorithm);
        assert_eq!(subkey["version"], 6);
        assert_eq!(subkey["encryption"], true);
        let sequoia = SQOP::default();
        let rpgp = RPGSOP::default();
        for (ciphertext, from_sequoia) in [
            (encrypt(&sequoia, &public)?, true),
            (encrypt(&rpgp, &public)?, false),
        ] {
            let packets = PacketPile::from_bytes(&ciphertext)?;
            let mut recipients = packets.children().filter_map(|p| match p {
                Packet::PKESK(k) => Some(k),
                _ => None,
            });
            let recipient = recipients.next().expect("recipient");
            assert_eq!(u8::from(recipient.pk_algo()), algorithm);
            assert!(recipients.next().is_none());
            assert!(!packets.children().any(|p| matches!(p, Packet::SKESK(_))));
            let recovered = if from_sequoia {
                decrypt(&rpgp, &secret, &ciphertext)?
            } else {
                decrypt(&sequoia, &secret, &ciphertext)?
            };
            assert_eq!(recovered, MESSAGE);
        }
    }
    Ok(())
}
