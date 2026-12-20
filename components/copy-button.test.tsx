/** @vitest-environment jsdom */

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { CopyButton } from "@/components/copy-button"

const writeText = vi.fn()

beforeEach(() => {
  writeText.mockReset()
  Object.defineProperty(window.navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  })
})

afterEach(() => {
  cleanup()
})

describe("CopyButton", () => {
  it("keeps its text ink on hover and moves only the ground", () => {
    render(<CopyButton text="secret-block" label="Copy statement" />)
    const className = screen.getByRole("button", {
      name: "Copy statement",
    }).className
    expect(className).not.toMatch(/hover:text-background/)
    expect(className).toMatch(/hover:bg-paper-deep/)
  })

  it("does not force a 44px min height", () => {
    render(<CopyButton text="secret-block" label="Copy statement" />)
    expect(
      screen.getByRole("button", { name: "Copy statement" }).className
    ).not.toMatch(/min-h-11/)
  })

  it("carries the one pale rule as its only boundary, and its text names it", () => {
    render(<CopyButton text="secret-block" label="Copy statement" />)
    const button = screen.getByRole("button", { name: "Copy statement" })
    expect(button.className).toMatch(/\bborder-line\b/)
    expect(button.className).not.toMatch(/\bborder-foreground\/\d/)
    expect(button.textContent).toBe("Copy")
  })

  it("takes its accessible name from context and still reads Copy", () => {
    render(<CopyButton text="secret-block" label="Copy public key" />)
    const button = screen.getByRole("button", { name: "Copy public key" })
    expect(button.textContent).toBe("Copy")
  })

  it("keeps a status region beside the button from first render", () => {
    render(<CopyButton text="secret-block" label="Copy statement" />)
    const status = screen.getByRole("status")
    expect(status.className).toMatch(/sr-only/)
    expect(status.textContent).toBe("")
    expect(
      screen
        .getByRole("button", { name: "Copy statement" })
        .getAttribute("aria-live")
    ).toBeNull()
  })

  it("copies text without renaming itself", async () => {
    writeText.mockResolvedValue(undefined)
    render(<CopyButton text="secret-block" label="Copy statement" />)

    const button = screen.getByRole("button", { name: "Copy statement" })
    fireEvent.click(button)

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith("secret-block")
    })
    await waitFor(() => {
      expect(button.textContent).toBe("Copied")
    })
    expect(button.getAttribute("aria-label")).toBe("Copy statement")
  })

  it("keeps one accessible name across idle, copied and failed", async () => {
    const names: Array<string | null> = []

    writeText.mockResolvedValue(undefined)
    const copied = render(
      <CopyButton text="secret-block" label="Copy statement" />
    )
    const succeeding = screen.getByRole("button")
    names.push(succeeding.getAttribute("aria-label"))
    fireEvent.click(succeeding)
    await waitFor(() => {
      expect(succeeding.textContent).toBe("Copied")
    })
    names.push(succeeding.getAttribute("aria-label"))
    copied.unmount()

    const error = vi.spyOn(console, "error").mockImplementation(() => undefined)
    writeText.mockRejectedValue(new Error("denied"))
    render(<CopyButton text="secret-block" label="Copy statement" />)
    const failing = screen.getByRole("button")
    fireEvent.click(failing)
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toContain("failed.")
    })
    names.push(failing.getAttribute("aria-label"))
    error.mockRestore()

    expect(names).toEqual([
      "Copy statement",
      "Copy statement",
      "Copy statement",
    ])
  })

  it("says copied in the control itself, announcing nothing on success", async () => {
    writeText.mockResolvedValue(undefined)
    render(<CopyButton text="secret-block" label="Copy statement" />)

    const button = screen.getByRole("button", { name: "Copy statement" })
    fireEvent.click(button)

    await waitFor(() => {
      expect(button.textContent).toBe("Copied")
    })
    expect(screen.getAllByRole("status")).toHaveLength(1)
    expect(screen.getByRole("status").textContent).toBe("")
  })

  it("hides its own text from assistive technology, so the name never shifts", async () => {
    writeText.mockResolvedValue(undefined)
    render(<CopyButton text="secret-block" label="Copy statement" />)

    const button = screen.getByRole("button", { name: "Copy statement" })
    expect(button.firstElementChild?.getAttribute("aria-hidden")).toBe("true")

    fireEvent.click(button)
    await waitFor(() => {
      expect(button.textContent).toBe("Copied")
    })

    expect(button.firstElementChild?.getAttribute("aria-hidden")).toBe("true")
    expect(
      screen.getByRole("button", { name: "Copy statement" })
    ).toBeInTheDocument()
  })

  it("returns to its caption after the window, under the same name", async () => {
    vi.useFakeTimers()
    writeText.mockResolvedValue(undefined)
    render(<CopyButton text="secret-block" label="Copy statement" />)

    const button = screen.getByRole("button", { name: "Copy statement" })
    fireEvent.click(button)
    await vi.waitFor(() => {
      expect(button.textContent).toBe("Copied")
    })

    await act(async () => {
      await vi.advanceTimersByTimeAsync(450)
    })

    expect(button.textContent).toBe("Copy")
    expect(button.getAttribute("aria-label")).toBe("Copy statement")
    vi.useRealTimers()
  })

  it("states the failure, names a fallback, and does not revert", async () => {
    vi.useFakeTimers()
    writeText.mockRejectedValue(new Error("denied"))
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined)
    render(
      <CopyButton
        text="secret-block"
        label="Copy statement"
        failureHint="Use the download link above this block."
      />
    )

    fireEvent.click(screen.getByRole("button", { name: "Copy statement" }))
    await vi.waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe(
        "Copy statement failed. Use the download link above this block."
      )
    })
    expect(screen.getByRole("status").className).not.toMatch(/sr-only/)

    await vi.advanceTimersByTimeAsync(5000)
    expect(screen.getByRole("status").textContent).toBe(
      "Copy statement failed. Use the download link above this block."
    )
    const button = screen.getByRole("button", { name: "Copy statement" })
    expect(button.textContent).toBe("Copy")
    expect(button.getAttribute("aria-label")).toContain(button.textContent)
    expect(error).toHaveBeenCalled()
    error.mockRestore()
    vi.useRealTimers()
  })
})
