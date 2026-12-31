import type { ReactElement, ReactNode } from "react"

import { MathFormula } from "@/components/blog/math-formula"

const captionClass =
  "font-display text-[0.9375rem] leading-[1.6] text-ink-mid italic md:max-w-[80ch] md:text-[1.0625rem] md:leading-[1.5]"

export function Figure({
  label,
  caption,
  children,
}: {
  readonly label: string
  readonly caption: ReactNode
  readonly children: ReactNode
}): ReactElement {
  return (
    <figure className="my-4 flex flex-col gap-2 md:my-6">
      <section
        aria-label={label}
        tabIndex={0}
        className="[scrollbar-width:thin] overflow-x-auto border border-line p-3"
      >
        {children}
      </section>
      <figcaption className={captionClass}>{caption}</figcaption>
    </figure>
  )
}

export function MathRow({
  tex,
  children,
}: {
  readonly tex: string
  readonly children: ReactNode
}): ReactElement {
  return (
    <div className="flex flex-col gap-5 md:my-2">
      {children}
      <div className="min-w-0 text-[1.25rem] md:text-[1.375rem]">
        <MathFormula display tex={tex} />
      </div>
    </div>
  )
}

export function Table({
  label,
  head,
  rows,
  caption,
}: {
  readonly label: string
  readonly head: readonly (
    string | { readonly label: string; readonly content: ReactNode }
  )[]
  readonly rows: readonly (readonly string[])[]
  readonly caption: ReactNode
}): ReactElement {
  const labels = head.map((cell) =>
    typeof cell === "string" ? cell : cell.label
  )
  return (
    <Figure label={label} caption={caption}>
      <table className="w-full border-collapse text-left font-display text-[1rem] leading-normal [overflow-wrap:normal] md:text-[1.125rem]">
        <thead className="max-sm:sr-only">
          <tr>
            {head.map((cell, index) => (
              <th
                key={labels[index]}
                scope="col"
                className="border-b border-ink p-2 align-bottom font-bold"
              >
                {typeof cell === "string" ? cell : cell.content}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([first, ...rest]) => (
            <tr
              key={first}
              className="max-sm:block max-sm:border-b max-sm:border-line max-sm:py-3"
            >
              <th
                scope="row"
                className="border-b border-line p-2 align-top font-bold max-sm:block max-sm:border-0 max-sm:py-1"
              >
                {first}
              </th>
              {rest.map((cell, index) => (
                <td
                  key={labels[index + 1]}
                  data-label={labels[index + 1]}
                  className="border-b border-line p-2 align-top max-sm:grid max-sm:grid-cols-[6.5rem_1fr] max-sm:gap-x-3 max-sm:border-0 max-sm:py-1 max-sm:before:text-ink-mid max-sm:before:content-[attr(data-label)]"
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Figure>
  )
}
