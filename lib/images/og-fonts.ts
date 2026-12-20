import { readFile } from "node:fs/promises"

import { fontFiles } from "@/lib/images/font-files"

export const ogFontFamily = {
  display: "Marcellus",
  text: "Cormorant Garamond",
} as const

type OgFont = {
  name: string
  data: ArrayBuffer
  weight: 400
  style: "normal"
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const { buffer, byteOffset, byteLength } = bytes
  if (!(buffer instanceof ArrayBuffer)) {
    throw new Error("Font bytes must view an ArrayBuffer")
  }

  return buffer.slice(byteOffset, byteOffset + byteLength)
}

export async function loadOgFonts(): Promise<OgFont[]> {
  const [marcellus, cormorant] = await Promise.all([
    readFile(fontFiles.marcellus),
    readFile(fontFiles.cormorant),
  ])

  return [
    {
      name: ogFontFamily.display,
      data: toArrayBuffer(marcellus),
      weight: 400,
      style: "normal",
    },
    {
      name: ogFontFamily.text,
      data: toArrayBuffer(cormorant),
      weight: 400,
      style: "normal",
    },
  ]
}
