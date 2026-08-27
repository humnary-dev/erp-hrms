import { chromium } from "playwright";
import { promises as fs } from "fs";
import path from "path";

async function main() {
  const dataFile = path.join(process.cwd(), "data", "terminations.json");
  try {
    await fs.unlink(dataFile);
  } catch {
    // ignore
  }

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    recordVideo: {
      dir: "/tmp/playwright-video",
      size: { width: 1280, height: 720 },
    },
    viewport: { width: 1280, height: 720 },
  });
  const page = await context.newPage();

  await page.goto("http://localhost:3000/terminations", {
    waitUntil: "networkidle",
  });
  await page.waitForSelector('[data-testid="term-card-term_001"]');
  await page.waitForTimeout(800);

  await page.screenshot({
    path: "/opt/cursor/artifacts/termination_board_initial.png",
    fullPage: true,
  });

  // Advance Siti Requested → Notice
  await page.locator('[data-testid="move-forward-term_001"]').click();
  await page.waitForTimeout(1200);

  // Advance Jonas Notice → Clearance
  await page.locator('[data-testid="move-forward-term_002"]').click();
  await page.waitForTimeout(1200);

  await page.screenshot({
    path: "/opt/cursor/artifacts/termination_board_after_moves.png",
    fullPage: true,
  });

  const videoPath = await page.video().path();
  await context.close();
  await browser.close();

  const dest = "/opt/cursor/artifacts/termination_board_advance_demo.webm";
  await fs.copyFile(videoPath, dest);
  console.log("video:", dest);
  console.log("PASS");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
