import { join } from "node:path"

const fontsource = join(process.cwd(), "node_modules/@fontsource")

export const fontFiles = {
  marcellus: join(
    fontsource,
    "marcellus/files/marcellus-latin-400-normal.woff"
  ),
  cormorant: join(
    fontsource,
    "cormorant-garamond/files/cormorant-garamond-latin-400-normal.woff"
  ),
} as const
