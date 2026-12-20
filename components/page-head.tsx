import type { ReactElement, ReactNode } from "react"

export function PageHead({
  eyebrow,
  title,
  lead,
  fullHeight = false,
  titleSize = "page",
  children,
}: {
  readonly eyebrow?: ReactNode
  readonly title: ReactNode
  readonly lead?: ReactNode
  readonly fullHeight?: boolean
  readonly titleSize?: "page" | "article"
  readonly children?: ReactNode
}): ReactElement {
  return (
    <header
      className={`flex flex-col items-center px-6 text-center sm:px-8 ${
        fullHeight
          ? "min-h-[calc(100svh-126px)] justify-center py-[6vh] lg:min-h-[calc(100svh-102px)]"
          : "py-[9vh]"
      }`}
    >
      {eyebrow === undefined ? null : <p className="label">{eyebrow}</p>}
      <h1
        className={`mt-[clamp(18px,3vh,30px)] max-w-[24ch] font-sc leading-[1.25] tracking-[0.15em] text-balance text-ink-deep sm:tracking-[0.2em] ${
          titleSize === "article"
            ? "text-[clamp(1.25rem,3.2vw,2rem)]"
            : "text-[clamp(1.5rem,4.4vw,2.75rem)]"
        }`}
      >
        {title}
      </h1>
      {lead === undefined ? null : (
        <p className="mt-6 max-w-[52ch] text-[1.0625rem] leading-[1.7] text-ink-mid italic sm:mt-8 sm:text-[1.1875rem]">
          {lead}
        </p>
      )}
      {children === undefined ? null : (
        <div className="flex w-full flex-col items-center">{children}</div>
      )}
    </header>
  )
}
