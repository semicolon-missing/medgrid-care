import { test, expect } from "@playwright/test";

// The demo click path from docs/CLICK_PATH.md. Fails on any page error.
test("demo click path runs without errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/");
  await expect(page.getByTestId("home-search")).toBeVisible();
  await page.goto("/treatments");
  await page.getByTestId("search-input").first().fill("knee");
  await page.getByTestId("search-submit").first().click();
  await expect(page.getByTestId("treatment-result").first()).toBeVisible();
  await page.getByTestId("treatment-result").first().click();
  await expect(page.getByTestId("treatment-title")).toBeVisible();
  await expect(page.getByTestId("assumption-label").first()).toBeVisible();

  await page.goto("/compare");
  await expect(page.getByTestId("compare-price").first()).toBeVisible();
  await page.getByTestId("compare-quote").first().click();
  await expect(page).toHaveURL(/\/quote/);
  await expect(async () => {
    await page.getByTestId("quote-prefill").click();
    await expect(page.getByLabel("Your name")).not.toHaveValue("", { timeout: 1000 });
  }).toPass();
  await page.getByTestId("quote-submit").click();
  await expect(page.getByTestId("quote-success")).toBeVisible();

  await page.goto("/hospitals");
  await page.getByTestId("hospital-list").getByRole("link").first().click();
  await expect(page.getByTestId("hospital-capacity")).toBeVisible();

  await page.goto("/synopsis");
  await expect(page.getByTestId("synopsis-document")).toBeVisible();

  expect(errors).toEqual([]);
});
