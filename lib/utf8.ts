const strict = new TextDecoder("utf-8", { fatal: true })

export function decodeUtf8(bytes: Uint8Array): string {
  return strict.decode(bytes)
}
