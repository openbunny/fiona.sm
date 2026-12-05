type AtomPerson = {
  readonly name: string
  readonly uri: string
}

type AtomFeedEntry = {
  readonly id: string
  readonly title: string
  readonly summary: string
  readonly content?: string | undefined
  readonly href: string
  readonly textHref: string
  readonly published: string
  readonly updated: string
  readonly author: AtomPerson
}

export type AtomFeedInput = {
  readonly id: string
  readonly title: string
  readonly href: string
  readonly selfHref: string
  readonly updated: string
  readonly authorName: string
  readonly authorEmail: string
  readonly entries: readonly AtomFeedEntry[]
}

function escapeXmlText(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
}

function escapeXmlAttr(value: string): string {
  return escapeXmlText(value).replaceAll('"', "&quot;")
}

function buildEntry(entry: AtomFeedEntry): string {
  return [
    "  <entry>",
    `    <id>${escapeXmlText(entry.id)}</id>`,
    `    <title>${escapeXmlText(entry.title)}</title>`,
    `    <summary>${escapeXmlText(entry.summary)}</summary>`,
    ...(entry.content === undefined
      ? []
      : [`    <content type="text">${escapeXmlText(entry.content)}</content>`]),
    `    <link rel="alternate" type="text/html" href="${escapeXmlAttr(entry.href)}" />`,
    `    <link rel="alternate" type="text/plain" href="${escapeXmlAttr(entry.textHref)}" />`,
    `    <published>${entry.published}</published>`,
    `    <updated>${entry.updated}</updated>`,
    "    <author>",
    `      <name>${escapeXmlText(entry.author.name)}</name>`,
    `      <uri>${escapeXmlText(entry.author.uri)}</uri>`,
    "    </author>",
    "  </entry>",
  ].join("\n")
}

export function buildAtomFeed(input: AtomFeedInput): string {
  const lines = [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom">',
    `  <id>${escapeXmlText(input.id)}</id>`,
    `  <title>${escapeXmlText(input.title)}</title>`,
    `  <updated>${input.updated}</updated>`,
    `  <link rel="alternate" href="${escapeXmlAttr(input.href)}" />`,
    `  <link rel="self" type="application/atom+xml" href="${escapeXmlAttr(input.selfHref)}" />`,
    "  <author>",
    `    <name>${escapeXmlText(input.authorName)}</name>`,
    `    <email>${escapeXmlText(input.authorEmail)}</email>`,
    "  </author>",
    ...input.entries.map(buildEntry),
    "</feed>",
  ]

  return `${lines.join("\n")}\n`
}
