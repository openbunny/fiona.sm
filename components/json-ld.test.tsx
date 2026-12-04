import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { JsonLd } from "@/components/json-ld"
import { inlineScriptHashes } from "@/lib/site/inline-script-hashes"

describe("JsonLd", () => {
  it("renders one data block whose payload parses back to the input", () => {
    const data = { "@type": "Thing", name: "</script><b>x</b>" }
    const html = renderToStaticMarkup(<JsonLd data={data} />)
    const payload =
      /^<script type="application\/ld\+json">(.*)<\/script>$/su.exec(html)?.[1]

    expect(payload).toBeDefined()
    expect(payload).not.toContain("<")
    expect(JSON.parse(payload ?? "")).toEqual(data)
  })

  it("is not an executable script, so the csp needs no hash for it", () => {
    const html = renderToStaticMarkup(<JsonLd data={{ "@type": "Thing" }} />)

    expect(inlineScriptHashes(html)).toEqual([])
  })
})
