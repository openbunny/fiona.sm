import "@testing-library/jest-dom/vitest"
import { vi } from "vitest"

vi.mock("next/font/local", () => ({
  default: ({ variable }: { readonly variable: string }) => ({
    className: "",
    variable: variable.replace(/^--/u, ""),
    style: { fontFamily: "" },
  }),
}))
