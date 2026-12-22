#![expect(
    clippy::expect_used,
    clippy::panic,
    reason = "an integration test reports a failed precondition by panicking"
)]

use std::collections::BTreeSet;
use std::io::Cursor;

use pqc_openpgp::{Profile, generate_tsk, inspect_report};
use rpgpie_sop::RPGSOP;
use sequoia_openpgp as openpgp;
use sequoia_sop::SQOP;

use openpgp::Packet;
use openpgp::crypto::{Password as KeyPassword, S2K, mpi};
use openpgp::packet::key::SecretKeyMaterial;
use openpgp::parse::Parse;
use openpgp::serialize::SerializeInto;
use openpgp::types::{AEADAlgorithm, SymmetricAlgorithm};
use sop::ops::Verification;
use sop::{Load, Password, SOP, Save};

#[derive(Clone, Copy, Debug)]
enum Implementation {
    Rpgp,
    Sequoia,
}

const IMPLEMENTATIONS: [Implementation; 2] = [Implementation::Rpgp, Implementation::Sequoia];

fn sign_with<'s, S: SOP<'s>>(
    sop: &'s S,
    key: &[u8],
    password: Option<&[u8]>,
    data: &[u8],
) -> sop::Result<Vec<u8>> {
    let keys = S::Keys::from_bytes(sop, key)?;
    let mut signer = sop.sign()?.keys(&keys)?;
    if let Some(password) = password {
        signer = signer.with_key_password(Password::new(password.to_vec())?)?;
    }
    let (_, signatures) = signer.data(&mut Cursor::new(data.to_vec()))?;
    let mut out = Vec::new();
    signatures.to_writer(false, &mut out)?;
    Ok(out)
}

fn verify_with<'s, S: SOP<'s>>(
    sop: &'s S,
    cert: &[u8],
    signature: &[u8],
    data: &[u8],
) -> sop::Result<Vec<Verification>> {
    let certs = S::Certs::from_bytes(sop, cert)?;
    let signatures = S::Sigs::from_bytes(sop, signature)?;
    let verifications = sop
        .verify()?
        .certs(&certs)?
        .signatures(&signatures)?
        .data(&mut Cursor::new(data.to_vec()))?;
    Ok(verifications)
}

fn sign(
    implementation: Implementation,
    key: &[u8],
    password: Option<&[u8]>,
    data: &[u8],
) -> sop::Result<Vec<u8>> {
    match implementation {
        Implementation::Rpgp => sign_with(&RPGSOP::default(), key, password, data),
        Implementation::Sequoia => sign_with(&SQOP::default(), key, password, data),
    }
}

fn verify(
    implementation: Implementation,
    cert: &[u8],
    signature: &[u8],
    data: &[u8],
) -> sop::Result<Vec<Verification>> {
    match implementation {
        Implementation::Rpgp => verify_with(&RPGSOP::default(), cert, signature, data),
        Implementation::Sequoia => verify_with(&SQOP::default(), cert, signature, data),
    }
}

struct Fixture {
    key: Vec<u8>,
    cert: Vec<u8>,
    fingerprint: String,
}

fn fixture(profile: Profile, password: Option<&str>) -> Fixture {
    let password = password.map(KeyPassword::from);
    let tsk = generate_tsk(
        profile,
        "TEST-ONLY interop <test@invalid>",
        30,
        password.as_ref(),
    )
    .expect("generate");
    let key = tsk.as_tsk().to_vec().expect("serialize key");
    let cert = tsk.to_vec().expect("serialize cert");
    let fingerprint = tsk.fingerprint().to_hex();
    Fixture {
        key,
        cert,
        fingerprint,
    }
}

fn accepted(result: &sop::Result<Vec<Verification>>, fingerprint: &str) -> bool {
    matches!(result, Ok(verifications)
        if verifications.len() == 1
            && verifications[0].signing_key_fingerprint().eq_ignore_ascii_case(fingerprint))
}

fn rejected(result: &sop::Result<Vec<Verification>>) -> bool {
    match result {
        Ok(verifications) => verifications.is_empty(),
        Err(_) => true,
    }
}

fn flip_within(signature: &[u8], component: &[u8]) -> Vec<u8> {
    let start = signature
        .windows(component.len())
        .position(|window| window == component)
        .expect("component bytes appear in the serialized packet");
    let mut corrupted = signature.to_vec();
    corrupted[start + component.len() / 2] ^= 1;
    assert_ne!(corrupted, signature);
    corrupted
}

fn components(signature: &[u8]) -> Vec<(&'static str, Vec<u8>)> {
    let Packet::Signature(parsed) = Packet::from_bytes(signature).expect("parse signature") else {
        panic!("not a signature packet");
    };
    match parsed.mpis() {
        mpi::Signature::MLDSA87_Ed448 { eddsa, mldsa } => {
            vec![("EdDSA", eddsa.to_vec()), ("ML-DSA", mldsa.to_vec())]
        }
        mpi::Signature::SLHDSA256s { sig } => vec![("SLH-DSA", sig.to_vec())],
        other => panic!("unexpected signature material {other:?}"),
    }
}

fn matrix(profile: Profile) {
    let message = b"TEST-ONLY synthetic statement\n";
    let tampered = b"TEST-ONLY synthetic statement.\n";
    let signer = fixture(profile, None);
    let stranger = fixture(Profile::MlDsa87Ed448, None);
    let report = inspect_report(&signer.cert, None).expect("inspect");
    assert_eq!(report["keys"][0]["algorithmId"], profile.algorithm_id());

    for by in IMPLEMENTATIONS {
        let signature = sign(by, &signer.key, None, message).expect("sign");
        let parts = components(&signature);
        assert_eq!(
            parts.len(),
            match profile {
                Profile::MlDsa87Ed448 => 2,
                Profile::SlhDsaShake256s => 1,
            }
        );
        for with in IMPLEMENTATIONS {
            let case = format!("{profile:?} signed by {by:?}, verified by {with:?}");
            assert!(
                accepted(
                    &verify(with, &signer.cert, &signature, message),
                    &signer.fingerprint
                ),
                "{case}: valid signature rejected"
            );
            assert!(
                rejected(&verify(with, &signer.cert, &signature, tampered)),
                "{case}: tampered message accepted"
            );
            let truncated = &signature[..signature.len() - 16];
            assert!(
                rejected(&verify(with, &signer.cert, truncated, message)),
                "{case}: truncated signature accepted"
            );
            for (name, component) in &parts {
                let corrupted = flip_within(&signature, component);
                assert!(
                    rejected(&verify(with, &signer.cert, &corrupted, message)),
                    "{case}: corrupted {name} component accepted"
                );
            }
            assert!(
                rejected(&verify(with, &stranger.cert, &signature, message)),
                "{case}: signature accepted under another issuer's certificate"
            );
        }
    }
}

#[test]
fn mldsa87_ed448() {
    matrix(Profile::MlDsa87Ed448);
}

#[test]
fn slhdsa_shake256s() {
    matrix(Profile::SlhDsaShake256s);
}

#[test]
fn encrypted_keys_use_argon2_and_aes256_ocb() {
    let tsk = generate_tsk(
        Profile::SlhDsaShake256s,
        "fixture <test@invalid>",
        30,
        Some(&KeyPassword::from("correct horse battery staple")),
    )
    .expect("generate");
    let Some(SecretKeyMaterial::Encrypted(encrypted)) = tsk.primary_key().key().optional_secret()
    else {
        panic!("the secret key is not encrypted");
    };
    assert!(matches!(
        encrypted.s2k(),
        S2K::Argon2 {
            t: 1,
            p: 4,
            m: 21,
            ..
        }
    ));
    assert_eq!(encrypted.algo(), SymmetricAlgorithm::AES256);
    assert_eq!(encrypted.aead_algo(), Some(AEADAlgorithm::OCB));
}

#[test]
fn encrypted_keys_need_their_password_in_both_implementations() {
    let message = b"TEST-ONLY encrypted\n";
    let password = "correct horse battery staple";
    for profile in [Profile::MlDsa87Ed448, Profile::SlhDsaShake256s] {
        encrypted_round_trip(profile, message, password);
    }
}

fn encrypted_round_trip(profile: Profile, message: &[u8], password: &str) {
    let signer = fixture(profile, Some(password));
    for by in IMPLEMENTATIONS {
        assert!(
            sign(by, &signer.key, None, message).is_err(),
            "{by:?} signed without the password"
        );
        assert!(
            sign(by, &signer.key, Some(b"wrong password value"), message).is_err(),
            "{by:?} signed with a wrong password"
        );
        let signature = sign(by, &signer.key, Some(password.as_bytes()), message).expect("sign");
        for with in IMPLEMENTATIONS {
            assert!(accepted(
                &verify(with, &signer.cert, &signature, message),
                &signer.fingerprint
            ));
        }
    }
}

const MLDSA87_HINT_OMEGA: usize = 75;
const MLDSA87_K: usize = 8;

fn duplicate_last_hint(mldsa: &[u8]) -> Option<Vec<u8>> {
    let hint = mldsa.len() - (MLDSA87_HINT_OMEGA + MLDSA87_K);
    let counts = &mldsa[hint + MLDSA87_HINT_OMEGA..];
    let total = usize::from(counts[MLDSA87_K - 1]);
    let before = usize::from(counts[MLDSA87_K - 2]);
    if total == before || total >= MLDSA87_HINT_OMEGA {
        return None;
    }
    let mut out = mldsa.to_vec();
    out[hint + total] = out[hint + total - 1];
    out[hint + MLDSA87_HINT_OMEGA + MLDSA87_K - 1] += 1;
    Some(out)
}

fn mldsa_component(signature: &[u8]) -> Vec<u8> {
    components(signature)
        .into_iter()
        .find(|(name, _)| *name == "ML-DSA")
        .expect("ML-DSA component")
        .1
}

fn lenient_hint_set(mldsa: &[u8]) -> Option<BTreeSet<(usize, u8)>> {
    let (indices, cuts) =
        mldsa[mldsa.len() - (MLDSA87_HINT_OMEGA + MLDSA87_K)..].split_at(MLDSA87_HINT_OMEGA);
    let mut set = BTreeSet::new();
    let mut start = 0;
    for (poly, &end) in cuts.iter().enumerate() {
        let end = usize::from(end);
        if end < start || end > MLDSA87_HINT_OMEGA {
            return None;
        }
        let slice = &indices[start..end];
        if !slice.windows(2).all(|w| w[0] <= w[1]) {
            return None;
        }
        set.extend(slice.iter().map(|&index| (poly, index)));
        start = end;
    }
    indices[start..].iter().all(|&b| b == 0).then_some(set)
}

fn with_repeated_hint(signature: &[u8]) -> Option<Vec<u8>> {
    let mldsa = mldsa_component(signature);
    let malleated = duplicate_last_hint(&mldsa)?;
    let start = signature
        .windows(mldsa.len())
        .position(|window| window == mldsa.as_slice())
        .expect("component bytes");
    let mut corrupted = signature.to_vec();
    corrupted[start..start + mldsa.len()].copy_from_slice(&malleated);
    Some(corrupted)
}

#[test]
fn a_repeated_mldsa_hint_index_is_rejected_by_both() {
    let message = b"TEST-ONLY malleability\n";
    let signer = fixture(Profile::MlDsa87Ed448, None);
    for by in IMPLEMENTATIONS {
        let (signature, corrupted) = (0..32)
            .find_map(|_| {
                let signature = sign(by, &signer.key, None, message).expect("sign");
                with_repeated_hint(&signature).map(|corrupted| (signature, corrupted))
            })
            .unwrap_or_else(|| {
                panic!("{by:?}: no signature with a spare hint slot in 32 attempts")
            });
        let (original, malleated) = (mldsa_component(&signature), mldsa_component(&corrupted));
        let field = original.len() - (MLDSA87_HINT_OMEGA + MLDSA87_K);
        assert_eq!(
            original[..field],
            malleated[..field],
            "{by:?}: c-tilde or z changed"
        );
        assert_ne!(original, malleated, "{by:?}: the hint field is unchanged");
        assert_eq!(
            lenient_hint_set(&original).expect("well-formed hint"),
            lenient_hint_set(&malleated).expect("non-decreasing hint"),
            "{by:?}: the malleated hint names other positions"
        );
        for with in IMPLEMENTATIONS {
            let case = format!("signed by {by:?}, verified by {with:?}");
            assert!(
                accepted(
                    &verify(with, &signer.cert, &signature, message),
                    &signer.fingerprint
                ),
                "{case}: the unmodified signature was rejected"
            );
            assert!(
                rejected(&verify(with, &signer.cert, &corrupted, message)),
                "{case}: a repeated hint index was accepted (GHSA-5x2r-hc65-25f9)"
            );
        }
    }
}
