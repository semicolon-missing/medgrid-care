import { test, expect } from "@playwright/test";

// The live-demo click path from docs/DEMO_SCRIPT.md. Fails on any page error.
test("demo click path: discover → quote → synopsis → coordinator", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  // Discover (T1, T3)
  await page.goto("/");
  await page.getByTestId("home-search").fill("knee");
  await page.getByTestId("home-search").press("Enter");
  await page.getByTestId("treatment-result").first().click();
  await expect(page.getByTestId("treatment-title")).toBeVisible();
  await expect(page.getByTestId("score-breakdown").first()).toBeVisible();
  await expect(page.getByTestId("source-stamp").first()).toBeVisible();

  // AYUSH (T2) and doctor levels (T4)
  await page.goto("/treatments?system=ayurveda");
  await page.getByTestId("treatment-result").first().click();
  await expect(page.getByTestId("evidence-label").first()).toBeVisible();
  await page.goto("/doctors/doc_04");
  await expect(page.getByTestId("verification-level-badge")).toHaveAttribute("data-level", "L0");

  // Quote without consent (T5)
  await page.goto("/compare");
  await page.getByTestId("compare-quote").first().click();
  await page.getByTestId("quote-prefill").click();
  await page.getByTestId("quote-consent").uncheck();
  await page.getByTestId("quote-submit").click();
  await expect(page.getByTestId("consent-blocked")).toBeVisible();

  // Missing record (T6), then complete it → quote in French (T7)
  await page.getByTestId("quote-consent").check();
  await page.getByLabel("Quote language").selectOption("French");
  await page.getByTestId("records-checklist").getByRole("checkbox").last().uncheck();
  await page.getByTestId("quote-submit").click();
  await expect(page.getByTestId("missing-files")).toContainText("Avant de pouvoir");
  await page.getByTestId("missing-files").getByRole("checkbox").first().check();
  await page.getByTestId("send-records").click();
  await expect(page.getByTestId("quote-letter")).toContainText("Votre devis gratuit");

  // Synopsis (T10)
  await page.getByTestId("open-synopsis").click();
  await page.getByTestId("generate-synopsis").click();
  await expect(page.getByTestId("synopsis-document")).toBeVisible();

  // Coordinator share log (T11)
  await page.goto("/login?as=staff");
  await page.getByLabel("Coordinator password").fill(process.env["STAFF_PASSWORD"] ?? "medgrid2024");
  await page.getByRole("button", { name: "Open coordinator console" }).click();
  await page.goto("/admin?tab=audit");
  await expect(page.getByTestId("audit-table")).toContainText("RECORDS_SHARED");

  expect(errors).toEqual([]);
});
