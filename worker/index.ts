type Env = {
  readonly ASSETS: { fetch(request: Request): Promise<Response> }
}

const notFound = {
  async fetch(request: Request, env: Env): Promise<Response> {
    const page = await env.ASSETS.fetch(
      new Request(new URL("/404", request.url), { headers: request.headers })
    )
    const headers = new Headers(page.headers)
    headers.set("Cache-Control", "public, max-age=0, must-revalidate")
    headers.delete("ETag")
    return new Response(request.method === "HEAD" ? null : page.body, {
      status: 404,
      headers,
    })
  },
}

export default notFound
