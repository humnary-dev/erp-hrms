import { chromium } from "playwright";
import { promises as fs } from "fs";
import path from "path";

async function main() {
  // Reset terminations seed
  const dataFile = path.join(process.cwd(), "data", "terminations.json");
  try {
    await fs.unlink(dataFile);
  } catch {
    // ignore
  }

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const logs = [];
  page.on("console", (msg) => logs.push(`[${msg.type()}] ${msg.text()}`));
  page.on("pageerror", (err) => logs.push(`[pageerror] ${err.message}`));

  await page.goto("http://localhost:3000/terminations", {
    waitUntil: "networkidle",
  });

  await page.waitForSelector('[data-testid="term-card-term_001"]');
  await page.screenshot({
    path: "/opt/cursor/artifacts/termination_board_before.png",
    fullPage: true,
  });

  const requestedBefore = await page
    .locator('[data-testid="column-requested"] .column-count')
    .textContent();
  console.log("requested before:", requestedBefore);

  await page.locator('[data-testid="move-forward-term_001"]').click();
  await page.waitForTimeout(1500);

  const requestedAfter = await page
    .locator('[data-testid="column-requested"] .column-count')
    .textContent();
  const noticeCount = await page
    .locator('[data-testid="column-notice"] .column-count')
    .textContent();
  const sitiInNotice = await page
    .locator('[data-testid="column-notice"] [data-testid="term-card-term_001"]')
    .count();

  await page.screenshot({
    path: "/opt/cursor/artifacts/termination_board_after_advance.png",
    fullPage: true,
  });

  console.log("requested after:", requestedAfter);
  console.log("notice count:", noticeCount);
  console.log("siti in notice:", sitiInNotice);
  console.log("logs:", logs.join("\n") || "(none)");

  if (requestedAfter !== "0" || sitiInNotice !== 1) {
    throw new Error("Advance button did not move Siti to Notice period");
  }

  await browser.close();
  console.log("PASS");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
