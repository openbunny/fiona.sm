"use client"

import { usePathname } from "next/navigation"
import { type ReactElement, createElement, use, useState } from "react"

import { serverMarkup } from "@/components/blog/server-markup"

type Slots = ReadonlyMap<string, string>

const pages = new Map<string, Promise<Slots>>()

function slotsIn(root: ParentNode): Slots {
  return new Map(
    Array.from(
      root.querySelectorAll<HTMLElement>("[data-slot-id]"),
      (slot) => [slot.dataset["slotId"] ?? "", slot.innerHTML] as const
    )
  )
}

async function fetchSlots(path: string): Promise<Slots> {
  const response = await fetch(path)
  if (!response.ok) {
    throw new Error(`${path} answered ${String(response.status)}`)
  }
  return slotsIn(
    new DOMParser().parseFromString(await response.text(), "text/html")
  )
}

function pageSlots(path: string): Promise<Slots> {
  const known = pages.get(path)
  if (known) return known
  const slots = fetchSlots(path)
  pages.set(path, slots)
  slots.catch(() => pages.delete(path))
  return slots
}

function presentMarkup(id: string): string | undefined {
  return (
    serverMarkup().get(id) ??
    (typeof document === "undefined"
      ? undefined
      : document.querySelector(`[data-slot-id="${id}"]`)?.innerHTML)
  )
}

export function MarkupSlot({
  as: tag,
  id,
  className,
}: {
  readonly as: "div" | "span"
  readonly id: string
  readonly className: string
}): ReactElement {
  const path = usePathname()
  const [present] = useState(() => presentMarkup(id))
  const markup = present ?? use(pageSlots(path)).get(id)
  if (markup === undefined) {
    throw new Error(`${path} carries no markup for slot ${id}`)
  }
  return createElement(tag, {
    className,
    "data-slot-id": id,
    dangerouslySetInnerHTML: { __html: markup },
    suppressHydrationWarning: true,
  })
}
