import {
  createMessage,
  enums,
  readCleartextMessage,
  readKeys,
  readSignature,
  unarmor,
  verify,
} from "openpgp"
import type { Key, KeyID } from "openpgp"

import { toIsoInstant } from "@/lib/iso-date"
import { classicalDigestProblem } from "@/lib/pqc/classical-profile"

const clearsignedBegin = "-----BEGIN PGP SIGNED MESSAGE-----"
const signatureBegin = "-----BEGIN PGP SIGNATURE-----"
const signatureEnd = "-----END PGP SIGNATURE-----"
const publicKeyBegin = "-----BEGIN PGP PUBLIC KEY BLOCK-----"
const publicKeyEnd = "-----END PGP PUBLIC KEY BLOCK-----"

const armorLineLength = 64
const crc24Init = 0xb704ce
const crc24Polynomial = 0x1864cfb

// nosemgrep: ts-comment-not-kept -- both reject sets equal OpenPGP.js's defaults on purpose, so the SHA-1 floor lib/openpgp-armor.test.ts pins does not depend on an upstream default.
const parserLimits = {
  maxDecompressedMessageSize: 4 * 1024 * 1024,
  ignoreMalformedPackets: false,
  ignoreUnsupportedPackets: false,
  rejectHashAlgorithms: new Set([enums.hash.md5, enums.hash.ripemd]),
  rejectMessageHashAlgorithms: new Set([
    enums.hash.md5,
    enums.hash.ripemd,
    enums.hash.sha1,
  ]),
}

function checkReadableText(input: string): void {
  if (
    /\r(?!\n)|\p{Bidi_Control}/u.test(input) ||
    /(?![\t\n\r])\p{Cc}/u.test(input)
  ) {
    throw new Error("OpenPGP text contains unsupported control characters")
  }
}

function mapAlgorithm(name: string): string {
  if (name === "ed25519" || name === "eddsaLegacy") {
    return "Ed25519"
  }

  if (name === "ed448") {
    return "Ed448"
  }

  if (name.startsWith("rsa")) {
    return "RSA"
  }

  if (name === "ecdsa") {
    return "ECDSA"
  }

  return name
}

function markerLines(armored: string, opening: boolean): string[] {
  const prefix = opening ? "-----BEGIN PGP " : "-----END PGP "
  const markers: string[] = []

  for (const raw of armored.split("\n")) {
    const line = raw.endsWith("\r") ? raw.slice(0, -1) : raw
    if (line.startsWith(prefix) && line.endsWith("-----")) {
      markers.push(line)
    }
  }

  return markers
}

function sameLines(found: string[], expected: readonly string[]): boolean {
  return (
    found.length === expected.length &&
    found.every((line, index) => line === expected[index])
  )
}

function onlyArmoredBlock(
  input: string,
  begins: readonly string[],
  ends: readonly string[],
  label: string
): string {
  if (input.length > 4 * 1024 * 1024)
    throw new Error("OpenPGP armor exceeds size limit")
  checkReadableText(input)
  const armored = input.trim()
  const first = begins.at(0)
  const last = ends.at(-1)

  if (
    first === undefined ||
    last === undefined ||
    !sameLines(markerLines(armored, true), begins) ||
    !sameLines(markerLines(armored, false), ends)
  ) {
    throw new Error(`${label} is not exactly one armored block`)
  }

  if (!armored.startsWith(first) || !armored.endsWith(last)) {
    throw new Error(`${label} carries text outside the armored block`)
  }

  return `${armored}\n`
}

async function parsePublicKey(
  armoredKey: string
): Promise<{ key: Key; armored: string }> {
  const armored = onlyArmoredBlock(
    armoredKey,
    [publicKeyBegin],
    [publicKeyEnd],
    "Public key"
  )
  const keys = await readKeys({ armoredKeys: armored, config: parserLimits })
  const key = keys.at(0)

  if (keys.length !== 1 || key === undefined) {
    throw new Error(
      `Public key armor carries ${keys.length} keys, expected exactly one`
    )
  }

  return { key, armored }
}

export type VerifiedSignature = {
  readonly primaryFingerprint: string
  readonly signerFingerprint: string
  readonly signatureCreatedAt: string
  readonly hashAlgorithm: enums.hash
}

function verifiedSigner(key: Key, keyID: KeyID) {
  const keys = key.getKeys(keyID)
  if (keys.length !== 1 || !keys[0]) {
    throw new Error(
      "Verified signature has no unambiguous signing key in the certificate"
    )
  }
  return {
    primaryFingerprint: key.getFingerprint().toLowerCase(),
    signerFingerprint: keys[0].getFingerprint().toLowerCase(),
  }
}

export async function verifyClearsignedBlock(
  clearsigned: string,
  armoredKey: string
): Promise<VerifiedSignature & { cleartext: string; armored: string }> {
  const armored = onlyArmoredBlock(
    clearsigned,
    [clearsignedBegin, signatureBegin],
    [signatureEnd],
    "Clearsigned message"
  )
  const { key } = await parsePublicKey(armoredKey)
  const message = await readCleartextMessage({
    cleartextMessage: armored,
    config: parserLimits,
  })
  const result = await verify({
    message,
    verificationKeys: key,
    expectSigned: true,
    config: parserLimits,
  })
  const verifiedSignature = result.signatures.at(0)
  if (result.signatures.length !== 1 || verifiedSignature === undefined) {
    throw new Error(
      `Clearsigned message has ${result.signatures.length} signatures, expected exactly one`
    )
  }

  await verifiedSignature.verified
  const signature = await verifiedSignature.signature
  const packet = signature.packets.at(0)
  const hashAlgorithm = packet?.hashAlgorithm
  const created = packet?.created
  if (
    signature.packets.length !== 1 ||
    hashAlgorithm === null ||
    hashAlgorithm === undefined ||
    created === null ||
    created === undefined
  ) {
    throw new Error("Verified signature has no unambiguous creation time")
  }

  return {
    ...verifiedSigner(key, verifiedSignature.keyID),
    hashAlgorithm,
    cleartext: result.data,
    armored,
    signatureCreatedAt: toIsoInstant(created),
  }
}

export async function fingerprintFromPublicKey(
  armoredKey: string
): Promise<string> {
  const { key } = await parsePublicKey(armoredKey)
  return key.getFingerprint().toUpperCase()
}

export async function algorithmFromPublicKey(
  armoredKey: string
): Promise<string> {
  const { key } = await parsePublicKey(armoredKey)
  return mapAlgorithm(key.getAlgorithmInfo().algorithm)
}

export async function binaryFromPublicKey(
  armoredKey: string
): Promise<Uint8Array> {
  const { key } = await parsePublicKey(armoredKey)
  return key.write()
}

export async function primaryUserIdFromPublicKey(
  armoredKey: string
): Promise<string> {
  const { key } = await parsePublicKey(armoredKey)
  const primary = await key.getPrimaryUser()
  const userId = primary.user.userID?.userID

  if (userId === undefined) {
    throw new Error("Public key has no primary user ID")
  }

  return userId
}

export async function verifiedPublicKeyArmor(
  armoredKey: string
): Promise<string> {
  const { armored } = await parsePublicKey(armoredKey)
  return armored
}

export async function verifyClearsigned(
  clearsigned: string,
  armoredKey: string
): Promise<string> {
  const { cleartext } = await verifyClearsignedBlock(clearsigned, armoredKey)
  return cleartext
}

export async function verifyClearsignedSha512(
  clearsigned: string,
  armoredKey: string
): Promise<string> {
  const { cleartext, hashAlgorithm } = await verifyClearsignedBlock(
    clearsigned,
    armoredKey
  )
  const problem = classicalDigestProblem("clearsigned message", hashAlgorithm)
  if (problem !== undefined) {
    throw new Error(problem)
  }
  return cleartext
}

export async function clearsignedCleartext(
  clearsigned: string
): Promise<string> {
  const armored = onlyArmoredBlock(
    clearsigned,
    [clearsignedBegin, signatureBegin],
    [signatureEnd],
    "Clearsigned message"
  )
  return (
    await readCleartextMessage({
      cleartextMessage: armored,
      config: parserLimits,
    })
  ).getText()
}

function crc24(bytes: Uint8Array): Uint8Array {
  let crc = crc24Init
  for (const byte of bytes) {
    crc ^= byte << 16
    for (let bit = 0; bit < 8; bit += 1) {
      crc <<= 1
      if (crc & 0x1000000) crc ^= crc24Polynomial
    }
  }
  return Uint8Array.of((crc >> 16) & 0xff, (crc >> 8) & 0xff, crc & 0xff)
}

function armorBlock(label: string, bytes: Uint8Array): string {
  const body = Buffer.from(bytes).toString("base64")
  const lines: string[] = []
  for (let index = 0; index < body.length; index += armorLineLength) {
    lines.push(body.slice(index, index + armorLineLength))
  }
  return [
    `-----BEGIN PGP ${label}-----`,
    "",
    ...lines,
    `=${Buffer.from(crc24(bytes)).toString("base64")}`,
    `-----END PGP ${label}-----`,
    "",
  ].join("\n")
}

function withoutTrailingWhitespace(line: string): string {
  return line.replace(/[ \t]+$/, "")
}

function dashEscaped(text: string): string {
  return text
    .split("\n")
    .map(withoutTrailingWhitespace)
    .map((line) => (/^(?:-|From )/.test(line) ? `- ${line}` : line))
    .join("\n")
}

export function asClearsignedBody(text: string): string {
  return text
    .split(/\r?\n/)
    .map(withoutTrailingWhitespace)
    .join("\n")
    .replace(/\n+$/, "")
}

async function hashHeader(signatureBytes: Uint8Array): Promise<string> {
  const signature = await readSignature({
    binarySignature: signatureBytes,
    config: parserLimits,
  })
  const names = signature.packets.map((packet) => {
    if (packet.hashAlgorithm === null) {
      throw new Error("Clearsigned signature names no hash algorithm")
    }
    return enums.read(enums.hash, packet.hashAlgorithm).toUpperCase()
  })
  return `Hash: ${[...new Set(names)].join(",")}`
}

export async function canonicalArmor(armored: string): Promise<string> {
  const block = await unarmor(armored)
  const data: unknown = block.data
  if (!(data instanceof Uint8Array)) {
    throw new Error("OpenPGP armor did not decode to bytes")
  }

  switch (block.type) {
    case enums.armor.publicKey:
      return armorBlock("PUBLIC KEY BLOCK", data)
    case enums.armor.signed:
      return [
        clearsignedBegin,
        await hashHeader(data),
        "",
        dashEscaped(block.text.replaceAll("\r\n", "\n")),
        armorBlock("SIGNATURE", data),
      ].join("\n")
    case enums.armor.signature:
      return armorBlock("SIGNATURE", data)
    default:
      throw new Error(`Unsupported OpenPGP armor type ${String(block.type)}`)
  }
}

export async function verifiedDetachedSignature(
  data: Uint8Array,
  armoredSignature: string,
  armoredKey: string
): Promise<VerifiedSignature> {
  const { key } = await parsePublicKey(armoredKey)
  const signature = await readSignature({
    armoredSignature: onlyArmoredBlock(
      armoredSignature,
      [signatureBegin],
      [signatureEnd],
      "Detached signature"
    ),
    config: parserLimits,
  })
  if (signature.packets.length !== 1) {
    throw new Error(
      `Detached signature has ${signature.packets.length} packets, expected exactly one`
    )
  }
  if (signature.packets.at(0)?.signatureType !== enums.signature.binary) {
    throw new Error(
      "Detached signature is not a binary (type 0x00) signature over the exact bytes"
    )
  }
  const message = await createMessage({ binary: data })
  const result = await verify({
    message,
    signature,
    verificationKeys: key,
    expectSigned: true,
    config: parserLimits,
    format: "binary",
  })
  const verified = result.signatures.at(0)
  if (result.signatures.length !== 1 || verified === undefined) {
    throw new Error("Detached signature verification produced no result")
  }
  await verified.verified
  const packet = signature.packets.at(0)
  const hashAlgorithm = packet?.hashAlgorithm
  const created = packet?.created
  if (
    hashAlgorithm === null ||
    hashAlgorithm === undefined ||
    created === null ||
    created === undefined
  ) {
    throw new Error("Verified signature has no creation time")
  }
  return {
    ...verifiedSigner(key, verified.keyID),
    hashAlgorithm,
    signatureCreatedAt: toIsoInstant(created),
  }
}
