import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

async function main() {
  const screenshotsDir = path.resolve(process.cwd(), "docs/screenshots");
  if (!fs.existsSync(screenshotsDir)) {
    fs.mkdirSync(screenshotsDir, { recursive: true });
  }

  // Start vite dev server if not already running
  console.log("Starting preview / dev server...");
  const devProcess = spawn("npx", ["vite", "--port", "8080"], {
    stdio: "inherit",
    shell: true,
  });

  // Wait 4 seconds for server
  await new Promise((resolve) => setTimeout(resolve, 4000));

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();

  try {
    // 1. Discover module (treatments)
    console.log("Navigating to Discover module...");
    await page.goto("http://localhost:8080/treatments", { waitUntil: "networkidle" });
    await page.getByTestId("search-input").first().fill("knee");
    await page.getByTestId("search-submit").first().click();
    await page.waitForTimeout(1000);
    const discoverPath = path.join(screenshotsDir, "figure_3_1_discover.png");
    await page.screenshot({ path: discoverPath, fullPage: false });
    console.log("Saved:", discoverPath);

    // 2. Quotes module
    console.log("Navigating to Quotes module...");
    await page.goto("http://localhost:8080/quote", { waitUntil: "networkidle" });
    await page.getByTestId("quote-prefill").click();
    await page.waitForTimeout(500);
    const quotesPath = path.join(screenshotsDir, "figure_3_2_quotes.png");
    await page.screenshot({ path: quotesPath, fullPage: false });
    console.log("Saved:", quotesPath);

    // 3. Synopsis module
    console.log("Navigating to Synopsis module...");
    await page.goto("http://localhost:8080/synopsis", { waitUntil: "networkidle" });
    await page.waitForTimeout(500);
    const synopsisPath = path.join(screenshotsDir, "figure_3_3_synopsis.png");
    await page.screenshot({ path: synopsisPath, fullPage: false });
    console.log("Saved:", synopsisPath);

    console.log("All 3 screenshots captured successfully!");
  } finally {
    await browser.close();
    devProcess.kill();
  }
}

main().catch((err) => {
  console.error("Screenshot capture failed:", err);
  process.exit(1);
});
