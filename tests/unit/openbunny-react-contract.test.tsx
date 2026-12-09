/** @vitest-environment jsdom */

import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import {
  Button,
  Plate,
  PlateHeader,
  SectionHeading,
  ShellCommand,
  shellTokens,
} from "@openbunny/react"
import { HOME_PLATE, PRIVACY_PLATE } from "@/lib/images/plates"

afterEach(() => {
  cleanup()
})

const kinds = (command: string): string =>
  shellTokens(command)
    .filter((token) => token.kind !== "space")
    .map((token) => `${token.kind}:${token.text}`)
    .join(" ")

describe("Button", () => {
  it("shows a focus ring and never rounds its corners", () => {
    render(<Button>Go</Button>)
    const button = screen.getByRole("button", { name: "Go" })

    expect(button.className).toMatch(/focus-visible:ring-ring/)
    expect(button.className).not.toMatch(/\brounded-/)
  })
})

describe("Plate", () => {
  it("swaps to the still frame when motion is reduced", () => {
    const { container } = render(<Plate asset={HOME_PLATE} />)
    const images = [...container.querySelectorAll("picture > img")]
    expect(images).toHaveLength(1)
    expect(images[0]).toHaveAttribute("src", HOME_PLATE.animatedSrc)
    expect(
      container.querySelector(
        'picture > source[media="(prefers-reduced-motion: reduce)"]'
      )
    ).toHaveAttribute("srcset", HOME_PLATE.staticSrc)
  })

  it("carries the asset's native dimensions on its image", () => {
    const { container } = render(<Plate asset={HOME_PLATE} />)

    for (const img of container.querySelectorAll("img")) {
      expect(img.getAttribute("width")).toBe(String(HOME_PLATE.width))
      expect(img.getAttribute("height")).toBe(String(HOME_PLATE.height))
    }
  })

  it("carries no name of its own, because a heading always names it", () => {
    const { container } = render(<Plate asset={HOME_PLATE} />)

    expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull()
    for (const img of container.querySelectorAll("img")) {
      expect(img.getAttribute("alt")).toBe("")
    }
    expect(screen.queryByRole("img")).toBeNull()
  })
})

describe("PlateHeader", () => {
  it("rules off the masthead, so a page cannot drift from the shared separator", () => {
    const { container } = render(
      <PlateHeader asset={PRIVACY_PLATE} plateClassName="w-[245px]" />
    )
    const header = container.querySelector("header")

    expect(header?.className).toBe("mt-6 border-b border-line")
  })

  it("renders both the animated and the reduced-motion source", () => {
    const { container } = render(
      <PlateHeader asset={PRIVACY_PLATE} plateClassName="w-[245px]" />
    )
    expect(container.querySelector("picture > img")).toHaveAttribute(
      "src",
      PRIVACY_PLATE.animatedSrc
    )
    expect(
      container.querySelector(
        'picture > source[media="(prefers-reduced-motion: reduce)"]'
      )
    ).toHaveAttribute("srcset", PRIVACY_PLATE.staticSrc)
  })

  it("passes the display width through to the plate", () => {
    const { container } = render(
      <PlateHeader asset={PRIVACY_PLATE} plateClassName="w-[245px]" />
    )

    expect(container.querySelector("span")?.className).toContain("w-[245px]")
  })
})

describe("SectionHeading", () => {
  it("carries the index visually without putting it in the accessible name", () => {
    render(<SectionHeading number="4">Verify</SectionHeading>)
    const heading = screen.getByRole("heading", { level: 2, name: "Verify" })
    const index = heading.querySelector("span")

    expect(index?.textContent).toBe("4")
    expect(index?.getAttribute("aria-hidden")).toBe("true")
  })
})

describe("ShellCommand", () => {
  it("marks a flag apart from the command word it modifies", () => {
    const { container } = render(<ShellCommand command="gpg --verify" />)
    const flag = container.querySelector(".tok-flag")
    const cmd = container.querySelector(".tok-cmd")

    expect(flag?.textContent).toBe("--verify")
    expect(cmd?.textContent).toBe("gpg")
    expect(flag?.className).not.toBe(cmd?.className)
  })

  it("leaves a quoted string token with no extra classes", () => {
    const { container } = render(<ShellCommand command="two 'b c'" />)
    const str = container.querySelector(".tok-str")

    expect(str?.className).toBe("tok-str")
  })
})

describe("shellTokens", () => {
  it("marks the program, its flags and its operands", () => {
    expect(kinds("curl -fsSO https://fiona.sm/fiona.asc")).toBe(
      "cmd:curl flag:-fsSO text:https://fiona.sm/fiona.asc"
    )
  })

  it("keeps a quoted argument whole, spaces included", () => {
    expect(kinds(`curl -H 'content-type: application/json'`)).toBe(
      "cmd:curl flag:-H str:'content-type: application/json'"
    )
  })

  it("starts a new program after a pipe", () => {
    expect(kinds("gpg --verify | awk -v x=1")).toBe(
      "cmd:gpg flag:--verify text:| cmd:awk flag:-v text:x=1"
    )
  })

  it("reassembles to the original command, whitespace and line breaks included", () => {
    const command = "curl \\\n  -d '{\"a\":1}'"
    expect(
      shellTokens(command)
        .map((token) => token.text)
        .join("")
    ).toBe(command)
  })

  it("rejects an unbalanced quote rather than colouring it wrongly", () => {
    expect(() => shellTokens("echo 'open")).toThrow(
      "Unbalanced quotes in command: echo 'open"
    )
  })
})

describe("shellTokens separators", () => {
  it("starts a new program after || and &&", () => {
    expect(kinds("a || b && c")).toBe("cmd:a text:|| cmd:b text:&& cmd:c")
  })
})
