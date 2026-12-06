import { inflateSync } from "node:zlib"

const activeContentNames = [
  "AA",
  "EF",
  "EmbeddedFile",
  "EmbeddedFiles",
  "JS",
  "JavaScript",
  "Launch",
  "OpenAction",
]
const opaqueEncodingNames = [
  "Encrypt",
  "DecodeParms",
  "ASCIIHexDecode",
  "ASCII85Decode",
  "LZWDecode",
  "RunLengthDecode",
  "CCITTFaxDecode",
  "JBIG2Decode",
  "JPXDecode",
  "Crypt",
]
const refusedNames = new Set([...activeContentNames, ...opaqueEncodingNames])
export const maxCompressionNesting = 4
const streamKeyword = /(?<!end)stream(?:\r\n|\n|\r)/gu
const name = /\/([^\0\t\n\f\r ()<>[\]{}/%]*)/gu

function zlibHeader(bytes: Buffer): boolean {
  const [cmf = 0, flg = 0] = bytes
  return (
    bytes.length >= 2 &&
    (cmf & 0x0f) === 8 &&
    cmf >> 4 <= 7 &&
    ((cmf << 8) | flg) % 31 === 0 &&
    (flg & 0x20) === 0
  )
}

export function pdfActiveContent(pdf: Buffer): string[] {
  const findings = new Set<string>()
  const layers = [pdf]
  for (const { index, 0: keyword } of pdf
    .toString("latin1")
    .matchAll(streamKeyword)) {
    let layer = pdf.subarray(index + keyword.length)
    for (let depth = 0; zlibHeader(layer); depth++) {
      if (depth === maxCompressionNesting) {
        findings.add(`compression nested over ${maxCompressionNesting} deep`)
        break
      }
      try {
        layer = inflateSync(layer)
      } catch {
        findings.add("a compressed stream that does not decode")
        break
      }
      layers.push(layer)
    }
  }
  for (const layer of layers) {
    for (const [, raw = ""] of layer.toString("latin1").matchAll(name)) {
      const decoded = raw.replaceAll(/#([0-9a-f]{2})/giu, (_, hex: string) =>
        String.fromCharCode(Number.parseInt(hex, 16))
      )
      if (refusedNames.has(decoded)) findings.add(`/${decoded}`)
    }
  }
  return [...findings].sort()
}
