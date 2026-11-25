import { chromium } from "@playwright/test";
import { join } from "node:path";
import { LIVE, recordingDir, replayContext } from "./record";
const [script, ...paths] = process.argv.slice(2);
const browser = await chromium.launch({ headless: true });
try {
  for (const path of paths) {
    const context = await replayContext(browser, recordingDir(join(import.meta.dir, "../../.data/fidelity/live"), path));
    const page = await context.newPage();
    await page.goto(LIVE + path, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForTimeout(2500);
    console.log("=== " + path + "\n" + await page.evaluate(script!));
    await context.close();
  }
} finally { await browser.close(); }
