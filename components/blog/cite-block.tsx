import type { ReactElement } from "react"

import { CopyButton } from "@/components/copy-button"
import type { Citation } from "@/lib/blog/citation"
import { bibtexCitation, plainCitation } from "@/lib/blog/citation"
import { proseClass } from "@/components/prose"

function CitationForm({
  label,
  text,
}: {
  readonly label: string
  readonly text: string
}): ReactElement {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-4">
        <span className="label">{label}</span>
        <CopyButton text={text} label={`Copy ${label} citation`} />
      </div>
      <pre className="border border-line px-4 py-2 font-mono text-[0.875rem] leading-[1.6] whitespace-pre-wrap">
        {text}
      </pre>
    </div>
  )
}

export function CiteBlock({
  id,
  citation,
}: {
  readonly id: string
  readonly citation: Citation
}): ReactElement {
  return (
    <details id={id} className="border-y border-line py-6">
      <summary className="label cursor-pointer py-1 text-ink-deep">
        Cite this post
      </summary>
      <div className="mt-6 flex flex-col gap-3">
        {citation.post.hidden ? null : (
          <p className={proseClass}>
            Each form carries the SHA-256 above and the date the manifest
            holding it was signed. Every revision stays published at{" "}
            <code>/posts/{citation.post.slug}/&lt;sha-256&gt;.txt</code>, named
            by its own digest, so a citation keeps resolving after the post is
            revised and the reader can confirm the file is the text that was
            cited by hashing it.
          </p>
        )}
        <CitationForm label="Plain" text={plainCitation(citation)} />
        <CitationForm label="BibTeX" text={bibtexCitation(citation)} />
      </div>
    </details>
  )
}
