import { cacheRevalidate, htmlContentType } from "../lib/site/site-constants"

type Env = {
  readonly ASSETS: { fetch(request: Request): Promise<Response> }
}

const notFound = {
  async fetch(request: Request, env: Env): Promise<Response> {
    const forwarded = new Headers()
    const encoding = request.headers.get("Accept-Encoding")
    if (encoding !== null) forwarded.set("Accept-Encoding", encoding)
    const page = await env.ASSETS.fetch(
      new Request(new URL("/404", request.url), { headers: forwarded })
    )
    const headers = new Headers(page.headers)
    headers.set("Content-Type", htmlContentType)
    headers.set("Cache-Control", cacheRevalidate)
    headers.delete("ETag")
    return new Response(request.method === "HEAD" ? null : page.body, {
      status: 404,
      headers,
    })
  },
}

export default notFound
