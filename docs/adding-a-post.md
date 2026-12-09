# Adding a blog post

Steps for an agent publishing a post. Each step ends on its completion
criterion. `app/blog/worms-wmd/` is a complete example of every step; copy
its shape rather than inventing one.

All visitor-facing text is lowercase (`AGENTS.md` §1): the title, the
prose, alt text, captions, the description, and reference fields. Keep the
author's own wording, spelling and punctuation; correct only a factual
claim, and tell the author which one and why.

## 1. Register the post

Add an entry to the top of `posts` in `lib/blog/posts.ts`: `slug`, `title`,
`description` (one sentence), `date` (ISO `YYYY-MM-DD`), `href`
(`/blog/<slug>`), and `artwork` if the post has a plate (step 2). The page
metadata, the atom feed, `/llms.txt` and the structured data all read
`description` from this entry. When a later edit changes the post, set
`updated` (ISO `YYYY-MM-DD`); the sitemap, the feed and the structured data
then report it as the modification date.

Every image file is named by the SHA-512 of its content (`AGENTS.md` §10).
Steps 2 and 4 rename each file they produce with:

```sh
f=<file> && mv "$f" "public/img/$(shasum -a 512 "$f" | cut -d' ' -f1).${f##*.}"
```

Done when the entry exists and `href` names the route step 3 creates.

## 2. Add the plate artwork

Skip this step for a post with no artwork; it then renders nothing in that
position.

The plate is drawn at 250 CSS px wide, from a 500 px wide source. Pixel art
must land on whole device pixels: scale it by an integer with
nearest-neighbour sampling, then pad it with transparency to the 500 px
canvas. Resampling by a fraction blurs it.

```sh
magick src.gif -coalesce -filter point -scale 200% -background none \
  -gravity center -extent 500x500 -strip -loop 0 scaled.gif
```

```sh
gif2webp -m 6 -q 100 scaled.gif -o plate.webp
```

```sh
magick "scaled.gif[0]" -coalesce -strip plate.png
```

`gif2webp` is lossless by default. Browsers play a GIF frame whose delay
is 10 ms or less at 100 ms, while WebP plays the stored duration, so set
each such frame (`gifsicle --info scaled.gif` lists the delays; `0.00s`
or `0.01s` qualify) to 100 ms with
`webpmux -duration 100,<frame>,<frame> plate.webp -o plate.webp`, frames
counted from 1. Rename both files into `public/img/` with the command in
step 1. Declare a
`<SLUG>_PLATE: PlateAsset` in `lib/images/plates.ts` with the two
`/img/...` paths and `width: 500, height: 500`, and set `artwork` to it in
`lib/blog/posts.ts`. The post's share card draws the static PNG from that
entry.

Done when `webpmux -info` on the WebP prints `Loop Count : 0`, the static
PNG is the animation's first frame at the same size, and both are
declared.

## 3. Write the route

Create `app/blog/<slug>/` with:

- `page.tsx`: `export const metadata = postMetadata(slug)`
  (`lib/blog/post-metadata.ts`), and `PostArticle` with a `references` array and a `body` built
  from `Paragraph` (`components/blog/post-article.tsx`); the `cite` argument
  of `body`, called as `{cite("id")}` or `{cite("a", "b")}` for one claim with
  several sources directly in the body's JSX, never inside another
  component; `Screenshot` for an in-body image and the `Reference` type, both
  from `@openbunny/react`; and `CommandLine`
  (`components/command-line.tsx`, the lowercase wrapper) for a shell
  command; `MathFormula` (`components/blog/math-formula.tsx`) typesets TeX
  into inline SVG at build time (`AGENTS.md` §3), inline or with `display`
  between paragraphs, and refuses a formula whose SVG would carry a `style`
  attribute. End the body with `<Paragraph>-f</Paragraph>`.
- `opengraph-image.tsx`: `const card = ogCardRoute("<slug>")` from
  `lib/images/og-cards.ts`, then `export const dynamic = "force-static"`,
  `export const dynamicParams = false`,
  `export const generateImageMetadata = card.generateImageMetadata` and
  `export default card.image`, as in `app/blog/worms-wmd/opengraph-image.tsx`.
  `generateImageMetadata` must be the last named export
  (`tests/unit/og-card-routes.test.ts`). Add a one-line description of the
  card's picture for the slug to `postPictures` in the same file; the type
  check fails until it exists. The card's artwork, title and `alt` come from
  the post's entry in `lib/blog/posts.ts`, with the blog plate for a post
  with no artwork.

Every external claim the author marks for citation gets a `Reference` whose
`url` resolves. Check each with `curl -sL -o /dev/null -w '%{http_code}'`.
GitHub answers `404` for a private repository as well as a missing one;
either way readers get that `404`, so tell the author.

A relation to another post on this site is not a hand-written `Reference`.
Add it to that post's `relations` in `lib/blog/posts.ts` as
`{ role, slug, sha256 }`. `role` is `follows`, `supersedes`, or `cites`, and
`sha256` is the name of a file already at `public/posts/<slug>/<sha256>.txt`.
In the body, cite it with `{cite(selfCiteId("<slug>"))}`. `PostArticle` builds
the reference, checks the archive, and lists the inbound relation on the
earlier post. The invariants are in `docs/architecture.md`.

Done when every citation the author asked for points to a reference whose
URL returns `200`, or the author has been told which one does not.

## 4. Add in-body images

Put files in `public/img/`, never `public/blog/`, which collides with the
`/blog` route. Render them through `Screenshot`, never a
bare `<img>` or `next/image`: the CSP blocks inline style attributes
(`AGENTS.md` §5), and `Screenshot` carries the house frame and caption.

The site is a static export with `images.unoptimized: true`, so nothing
resizes or re-encodes an image after it is committed: the file in
`public/` is the file every reader downloads. The body column is at most
`65ch`, so a source wider than 1440 px adds bytes and no detail on a 2x
display. Encode each image as WebP, at most 1440 px wide, keeping the
source's aspect ratio, pass the encoded size as `width` and `height`, and
rename the result with the command in step 1:

```sh
cwebp -q 80 -m 6 -metadata none -resize 1440 0 src.png -o shot.webp
```

`-metadata none` drops EXIF location and device data. Confirm with
`exiftool <file>`; strip with `exiftool -all= <file>` if any remains.

Done when every image renders through `Screenshot` with lowercase `alt`
text that states what the picture shows, is WebP at most 1440 px wide
under its SHA-512 name, with `width` and `height` matching the file, and
carries no metadata.

## 5. Test

`components/blog/post-article.test.tsx` and
`lib/blog/post-metadata.test.ts` check every entry in `posts`: title, date,
metadata, artwork, site bar, footer, manifest note, the `-f` ending,
citation back-links and the archived revisions of its relations. Write
`app/blog/<slug>/page.test.tsx` for what only this post has: citation order
and numbering, reference URLs, commands, in-body images and specific phrases,
as `app/blog/worms-wmd/page.test.tsx` does. Citation numbers follow first
appearance; a source cited twice reuses its number and gets one back-link per
citation. Add a pattern for the card's picture to `pictures` in
`lib/images/og-cards.test.ts`.

Done when this command passes:

```sh
bun x --no-install vitest run app/blog/<slug> components/blog lib/blog lib/images tests/unit/image-names.test.ts tests/unit/og-card-routes.test.ts
```

## 6. Prepare the article text

Finish editorial review. `/feed.xml` and `/llms-full.txt` read the post's
normalised text from `public/posts/<slug>.txt`, so a full build cannot
prerender them until it exists. Follow step 1 of the
[manifest procedure](post-manifest.md#regenerating-and-signing) to prerender
the blog routes and generate the candidate texts into private storage. Run
the targeted tests in the candidate checkout with the generated companions.
Check the previously published archive bytes and review the new entries.
Run the full gates on the assembled signed candidate in step 7.

## 7. Hand off the manifest

The release gate refuses a new post until the owner signs its manifest
entry and both post-quantum keys sign the exact clearsigned manifest. Finish
the editorial review and build before any signature. Follow the
[manifest procedure](post-manifest.md#regenerating-and-signing) to freeze the
reviewed input outside the checkout, collect owner signatures, verify the
candidate and assemble the public files. The owner makes one commit after the
release gate passes, then pushes it.
