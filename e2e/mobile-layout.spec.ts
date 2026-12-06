import { globSync } from "node:fs"

import { expect, test } from "@playwright/test"

const routes = globSync("out/**/*.html")
  .map((file) =>
    `/${file.slice("out/".length, -".html".length)}`.replace(
      /(^|\/)index$/,
      "$1"
    )
  )
  .sort()

test.use({ viewport: { width: 320, height: 720 } })

type Violations = {
  readonly overflow: number
  readonly smallText: string[]
  readonly radius: string[]
  readonly borders: string[]
  readonly accent: string[]
  readonly targets: string[]
  readonly monoInText: string[]
}

function measure(): Violations {
  const MIN_TEXT_PX = 11.5
  const TARGET_PX = 24

  const resolve = (value: string): string => {
    const probe = document.createElement("span")
    probe.style.color = value
    document.body.append(probe)
    const color = getComputedStyle(probe).color
    probe.remove()
    return color
  }
  const line = resolve("var(--line)")
  const displayExHeight = Number.parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue(
      "--font-display-ex"
    )
  )
  const sprout = resolve("var(--sprout)")

  const shown = (element: Element): boolean => {
    if (element.closest("details:not([open]) > :not(summary)")) return false
    for (let at: Element | null = element; at; at = at.parentElement) {
      const style = getComputedStyle(at)
      const box = at.getBoundingClientRect()
      if (style.display === "none" || style.visibility === "hidden") {
        return false
      }
      if (box.width <= 1 && box.height <= 1) return false
    }
    return true
  }
  const label = (element: Element): string =>
    `<${element.tagName.toLowerCase()}> "${(element.textContent ?? "").trim().slice(0, 40)}"`

  const smallText: string[] = []
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  const checked = new Set<Element>()
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement
    if (
      parent === null ||
      checked.has(parent) ||
      (node.textContent ?? "").trim() === "" ||
      parent.closest("svg, script, style, noscript, template") !== null
    ) {
      continue
    }
    checked.add(parent)
    const size = Number.parseFloat(getComputedStyle(parent).fontSize)
    if (size < MIN_TEXT_PX && shown(parent)) {
      smallText.push(`${size.toFixed(2)}px ${label(parent)}`)
    }
  }

  const monoInText: string[] = []
  for (const element of document.body.querySelectorAll("*")) {
    const parent = element.parentElement
    if (parent === null || !shown(element)) continue
    const style = getComputedStyle(element)
    const outer = getComputedStyle(parent)
    if (
      style.display !== "inline" ||
      !style.fontFamily.includes("JetBrains Mono") ||
      !outer.fontFamily.includes("Courier Prime")
    ) {
      continue
    }
    const adjust = Number.parseFloat(style.fontSizeAdjust)
    if (style.fontSize !== outer.fontSize || adjust !== displayExHeight) {
      monoInText.push(
        `${style.fontSize} adjusted ${style.fontSizeAdjust} in ${outer.fontSize} ${label(element)}`
      )
    }
  }

  const radius: string[] = []
  const borders: string[] = []
  const accent: string[] = []
  for (const element of document.body.querySelectorAll("*")) {
    if (element.closest("svg") !== null || !shown(element)) continue
    const style = getComputedStyle(element)
    const corners = [
      style.borderTopLeftRadius,
      style.borderTopRightRadius,
      style.borderBottomLeftRadius,
      style.borderBottomRightRadius,
    ]
    if (corners.some((corner) => Number.parseFloat(corner) > 0)) {
      radius.push(label(element))
    }
    for (const side of ["Top", "Right", "Bottom", "Left"] as const) {
      const width = Number.parseFloat(style[`border${side}Width`])
      if (width === 0 || style[`border${side}Style`] === "none") continue
      const color = style[`border${side}Color`]
      if (width !== 1 || color !== line) {
        borders.push(
          `${side.toLowerCase()} ${String(width)}px ${color} ${label(element)}`
        )
      }
    }
    const usesAccent =
      style.color === sprout ||
      style.backgroundColor === sprout ||
      (["Top", "Right", "Bottom", "Left"] as const).some(
        (side) =>
          style[`border${side}Color`] === sprout &&
          Number.parseFloat(style[`border${side}Width`]) > 0
      )
    if (usesAccent && element.closest("[data-state]") === null) {
      accent.push(label(element))
    }
  }

  const targets = [
    ...document.querySelectorAll(
      "a[href], button, summary, input:not([type=hidden]), select, textarea, [tabindex]:not([tabindex='-1'])"
    ),
  ]
    .filter(shown)
    .map((element) => ({ element, box: element.getBoundingClientRect() }))
  const inSentence = (element: Element): boolean => {
    if (getComputedStyle(element).display !== "inline") return false
    let block = element.parentElement
    while (block && getComputedStyle(block).display === "inline") {
      block = block.parentElement
    }
    const own = (element.textContent ?? "").trim().length
    return (block?.textContent ?? "").trim().length > own + 15
  }
  const small: string[] = []
  for (const { element, box } of targets) {
    if (box.width >= TARGET_PX && box.height >= TARGET_PX) continue
    if (inSentence(element)) continue
    const x = box.left + box.width / 2
    const y = box.top + box.height / 2
    const clash = targets.find(({ element: other, box: near }) => {
      if (
        other === element ||
        other.contains(element) ||
        element.contains(other)
      ) {
        return false
      }
      const dx = x - Math.max(near.left, Math.min(x, near.right))
      const dy = y - Math.max(near.top, Math.min(y, near.bottom))
      if (Math.hypot(dx, dy) < TARGET_PX / 2) return true
      const otherSmall = near.width < TARGET_PX || near.height < TARGET_PX
      return (
        otherSmall &&
        Math.hypot(
          x - (near.left + near.width / 2),
          y - (near.top + near.height / 2)
        ) < TARGET_PX
      )
    })
    if (clash !== undefined) {
      small.push(
        `${box.width.toFixed(0)}x${box.height.toFixed(0)} ${label(element)} beside ${label(clash.element)}`
      )
    }
  }

  return {
    overflow:
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
    smallText,
    radius,
    borders,
    accent,
    targets: small,
    monoInText,
  }
}

test("finds exported pages to check", () => {
  expect(
    routes,
    "out/ holds no HTML page; build the site before running this spec"
  ).not.toEqual([])
})

for (const route of routes) {
  test(`lays out ${route} for a 320 px phone`, async ({ page }) => {
    await page.goto(route)
    const found = await page.evaluate(measure)

    expect.soft(found.overflow, "scrolls sideways").toBe(0)
    expect.soft(found.smallText, "text below 11.5 px").toEqual([])
    expect.soft(found.radius, "rounded corners").toEqual([])
    expect
      .soft(found.borders, "a border that is not 1px var(--line)")
      .toEqual([])
    expect
      .soft(found.accent, "the accent outside an element marked data-state")
      .toEqual([])
    expect
      .soft(found.targets, "tap targets under 24 px without 24 px spacing")
      .toEqual([])
    expect
      .soft(
        found.monoInText,
        "inline mono text not at its sentence's size and x-height"
      )
      .toEqual([])
  })
}
