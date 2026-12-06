import { deflateSync } from "node:zlib"
import { describe, expect, it } from "vitest"

import {
  maxCompressionNesting,
  pdfActiveContent,
} from "@/lib/publish/pdf-active-content"

function lines(...parts: string[]): string {
  return parts.map((part) => `${part}\n`).join("")
}

function pdf(...objects: (string | Buffer)[]): Buffer {
  return Buffer.concat(
    [
      lines(
        "%PDF-1.7",
        "1 0 obj",
        "<< /Type /Catalog /Pages 2 0 R >>",
        "endobj"
      ),
      ...objects,
      "trailer\n<< /Root 1 0 R >>\n%%EOF\n",
    ].map((part) =>
      typeof part === "string" ? Buffer.from(part, "latin1") : part
    )
  )
}

function stream(dictionary: string, body: Buffer): Buffer {
  return Buffer.concat([
    Buffer.from(
      `3 0 obj\n<< ${dictionary} /Length ${body.length} >>\nstream\n`
    ),
    body,
    Buffer.from(lines("", "endstream", "endobj")),
  ])
}

function objectStream(objects: string, compressions = 1): Buffer {
  let body = Buffer.from(objects, "latin1")
  for (let layer = 0; layer < compressions; layer++) body = deflateSync(body)
  const filter = Array(compressions).fill("/FlateDecode").join(" ")
  return stream(`/Type /ObjStm /N 1 /First 4 /Filter [${filter}]`, body)
}

describe("pdf active content scan", () => {
  it("passes a document with no action", () => {
    expect(pdfActiveContent(pdf())).toEqual([])
  })

  it.each([
    ["an open action", "<< /OpenAction 5 0 R >>", ["/OpenAction"]],
    [
      "javascript",
      "<< /S /JavaScript /JS (app.alert(1)) >>",
      ["/JS", "/JavaScript"],
    ],
    ["an additional action", "<< /AA << /O 5 0 R >> >>", ["/AA"]],
    ["a launch action", "<< /S /Launch /F (calc) >>", ["/Launch"]],
    ["an embedded file", "<< /Type /EmbeddedFile >>", ["/EmbeddedFile"]],
    ["an attachment tree", "<< /EmbeddedFiles 6 0 R >>", ["/EmbeddedFiles"]],
    [
      "a file specification",
      "<< /Type /Filespec /EF << /F 7 0 R >> >>",
      ["/EF"],
    ],
    ["a hex-escaped name", "<< /J#53 (app.alert(1)) >>", ["/JS"]],
    ["an encrypted document", "<< /Encrypt 9 0 R >>", ["/Encrypt"]],
  ])("refuses %s in a plain object", (_, object, expected) => {
    expect(pdfActiveContent(pdf(lines("4 0 obj", object, "endobj")))).toEqual(
      expected
    )
  })

  it("refuses an action inside a compressed object stream", () => {
    expect(
      pdfActiveContent(pdf(objectStream("5 0 << /AA << /O 6 0 R >> >>")))
    ).toEqual(["/AA"])
  })

  it("refuses an action inside a doubly compressed object stream", () => {
    expect(
      pdfActiveContent(pdf(objectStream("5 0 << /S /Launch >>", 2)))
    ).toEqual(["/Launch"])
  })

  it("refuses compression nested deeper than it decodes", () => {
    expect(
      pdfActiveContent(
        pdf(objectStream("5 0 << >>", maxCompressionNesting + 1))
      )
    ).toEqual([`compression nested over ${maxCompressionNesting} deep`])
  })

  it("refuses a truncated compressed stream", () => {
    const body = deflateSync(
      Buffer.from("5 0 << /OpenAction 6 0 R >> ".repeat(40))
    )
    expect(
      pdfActiveContent(
        pdf(stream("/Type /ObjStm /Filter /FlateDecode", body.subarray(0, -8)))
      )
    ).toEqual(["a compressed stream that does not decode"])
  })

  it.each([
    ["/Filter /LZWDecode", "/LZWDecode"],
    ["/Filter /ASCII85Decode", "/ASCII85Decode"],
    ["/Filter /FlateDecode /DecodeParms << /Predictor 12 >>", "/DecodeParms"],
  ])("refuses a stream it cannot see through: %s", (dictionary, expected) => {
    const body = Buffer.from("5 0 << >>")
    expect(
      pdfActiveContent(pdf(stream(`/Type /ObjStm ${dictionary}`, body)))
    ).toEqual([expected])
  })
})
