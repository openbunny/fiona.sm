import localFont from "next/font/local"

const marcellus = localFont({
  src: "../node_modules/@fontsource/marcellus/files/marcellus-latin-400-normal.woff2",
  weight: "400",
  display: "swap",
  variable: "--font-marcellus",
  adjustFontFallback: false,
  fallback: ["Marcellus Caps Fallback", "serif"],
})

const cormorantExt = localFont({
  src: [
    {
      path: "../node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-ext-400-normal.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-ext-400-italic.woff2",
      weight: "400",
      style: "italic",
    },
  ],
  display: "swap",
  preload: false,
  variable: "--font-cormorant-ext",
  adjustFontFallback: false,
})

const cormorant = localFont({
  src: [
    {
      path: "../node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-400-normal.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-400-italic.woff2",
      weight: "400",
      style: "italic",
    },
    {
      path: "../node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-700-normal.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  display: "swap",
  variable: "--font-cormorant",
  adjustFontFallback: false,
  fallback: ["cormorantExt", "Cormorant Garamond Fallback"],
})

export const fontClassName = `antialiased ${marcellus.variable} ${cormorant.variable} ${cormorantExt.variable}`
