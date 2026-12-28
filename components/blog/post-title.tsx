import type { ReactElement } from "react"

export function PostTitle({ title }: { readonly title: string }): ReactElement {
  const [before = "", ...after] = title.split(/\bn\b/)
  return (
    <>
      {before}
      {after.map((text) => (
        <span key={text}>
          <i className="font-display normal-case">n</i>
          {text}
        </span>
      ))}
    </>
  )
}
