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

export function loadOgFonts(): Promise<OgFont[]> {
  return Promise.all(
    (
      [
        [ogFontFamily.display, fontFiles.marcellus],
        [ogFontFamily.text, fontFiles.cormorant],
      ] as const
    ).map(async ([name, path]): Promise<OgFont> => ({
      name,
      data: toArrayBuffer(await readFile(path)),
      weight: 400,
      style: "normal",
    }))
  )
}
