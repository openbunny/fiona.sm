/** @vitest-environment jsdom */

import { cleanup, render } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { ShellCommand } from "@/components/shell-command"
import { shellTokens } from "@/lib/shell/shell-tokens"

afterEach(() => {
  cleanup()
})

const kinds = (command: string): string =>
  shellTokens(command)
    .filter((token) => token.kind !== "space")
    .map((token) => `${token.kind}:${token.text}`)
    .join(" ")

describe("ShellCommand", () => {
  it("marks a flag apart from the command word it modifies", () => {
    const { container } = render(
      <ShellCommand tokens={shellTokens("gpg --verify")} />
    )
    const flag = container.querySelector(".tok-flag")
    const cmd = container.querySelector(".tok-cmd")

    expect(flag?.textContent).toBe("--verify")
    expect(cmd?.textContent).toBe("gpg")
    expect(flag?.className).not.toBe(cmd?.className)
  })

  it("leaves a quoted string token with no extra classes", () => {
    const { container } = render(
      <ShellCommand tokens={shellTokens("two 'b c'")} />
    )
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
