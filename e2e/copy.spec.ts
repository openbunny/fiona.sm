import { expect, test } from "@playwright/test"
import type { Locator, Page } from "@playwright/test"

import { verifyClearsignedBlock } from "@/lib/openpgp-armor"
import { canary } from "@/lib/canary/canary"
import { proofOfDateCommands } from "@/lib/canary/proof-of-date"

function commandsUnder(page: Page, title: string): Locator {
  return page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) })
    .getByRole("listitem")
}

function firstProofOfDateCommand(): string {
  const [request] = proofOfDateCommands(canary.moneroBlockHeight)
  if (request === undefined) {
    throw new Error("proofOfDateCommands returned nothing to assert against")
  }
  return request
}

function copyControlUnder(page: Page, title: string): Locator {
  return page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) })
    .getByRole("button")
    .first()
}

function statementStatus(page: Page): Locator {
  return page.locator("#statement").getByRole("status")
}

const failureCaption =
  "Copy statement failed. Use the download link beside this button."

const MINIMUM_COPY_CONTROLS = 6

async function copyControlCountOf(page: Page): Promise<number> {
  const count = await page.getByRole("button", { name: /^Copy/ }).count()
  expect(
    count,
    "the canary page rendered too few copy controls to be the page under test"
  ).toBeGreaterThanOrEqual(MINIMUM_COPY_CONTROLS)
  return count
}

test("copies the signed statement", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  await page.goto("/canary")
  const button = page.getByRole("button", { name: "Copy statement" })
  await button.click()
  await expect(button).toHaveText("Copied")
  await expect(statementStatus(page)).toHaveText("")
  await expect(button).toHaveText("Copy")
  const clip = await page.evaluate(() => navigator.clipboard.readText())
  const { cleartext } = await verifyClearsignedBlock(
    canary.signedStatement,
    canary.publicKey
  )
  expect(clip).toBe(cleartext)
  await expect(page.locator("#statement pre")).toHaveJSProperty(
    "textContent",
    cleartext
  )
})

test("never renames the copy control, in any state", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  await page.goto("/canary")

  const button = copyControlUnder(page, "Statement")
  const names: Array<string | null> = []

  names.push(await button.getAttribute("aria-label"))
  await button.click()
  await expect(button).toHaveText("Copied")
  names.push(await button.getAttribute("aria-label"))
  await expect(button).toHaveText("Copy")
  names.push(await button.getAttribute("aria-label"))

  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: () => Promise.reject(new Error("Clipboard denied")),
      },
    })
  })
  await page.goto("/canary")
  const denied = copyControlUnder(page, "Statement")
  await denied.click()
  await expect(statementStatus(page)).toHaveText(failureCaption)
  names.push(await denied.getAttribute("aria-label"))

  expect(names).toEqual([
    "Copy statement",
    "Copy statement",
    "Copy statement",
    "Copy statement",
  ])
})

test("offers one copy field per verify command", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  await page.goto("/canary")
  const commands = commandsUnder(page, "Verify")
  await expect(commands).toHaveCount(6)

  const download =
    "curl -fsS --fail-early -O https://fiona.sm/fiona.asc -O https://fiona.sm/canary.asc"
  await commands
    .nth(1)
    .getByRole("button", { name: `Copy command: ${download}` })
    .click()
  const clip = await page.evaluate(() => navigator.clipboard.readText())
  expect(clip).toBe(download)
  expect(clip).not.toContain("$")
})

test("offers the proof-of-date request as one copyable command", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  await page.goto("/canary")

  const request = firstProofOfDateCommand()

  const commands = commandsUnder(page, "Proof of date")
  await expect(commands).toHaveCount(1)

  await commands
    .getByRole("button", { name: `Copy command: ${request}` })
    .click()

  const clip = await page.evaluate(() => navigator.clipboard.readText())
  expect(clip).toBe(request)
  expect(clip).toContain(String(canary.moneroBlockHeight))
  expect(clip).not.toContain("$")
})

test("confirms the copy visibly, and silently", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  await page.goto("/canary")

  const button = page.getByRole("button", { name: "Copy statement" })
  await expect(button).toHaveText("Copy")

  await button.click()
  await expect(button).toHaveText("Copied")
  await expect(button).toHaveAccessibleName("Copy statement")
  await expect(page.getByRole("status")).toHaveCount(
    await copyControlCountOf(page)
  )
  await expect(statementStatus(page)).toHaveText("")

  await expect(button).toHaveText("Copy")
})

test("shows a useful fallback when clipboard access fails", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: () => Promise.reject(new Error("Clipboard denied")),
      },
    })
  })
  await page.goto("/canary")

  const statuses = page.getByRole("status")
  const silence = Array.from(
    { length: (await copyControlCountOf(page)) - 1 },
    () => ""
  )
  await expect(statuses).toHaveCount(silence.length + 1)
  await expect(statuses).toHaveText(["", ...silence])

  await page.getByRole("button", { name: "Copy statement" }).click()

  await expect(page.getByRole("button", { name: "Copy statement" })).toHaveText(
    "Copy"
  )
  await expect(statementStatus(page)).toBeVisible()
  await expect(statementStatus(page)).toHaveText(failureCaption)
  await expect(statuses.filter({ hasText: /./u })).toHaveCount(1)
})
