import { expect, test } from "@playwright/test"

test("resolves no host name for the browser under test", async ({ page }) => {
  expect((await page.goto("/"))?.status()).toBe(200)
  await expect(page.goto("https://example.com/")).rejects.toThrow(
    /ERR_NAME_NOT_RESOLVED/u
  )
})
