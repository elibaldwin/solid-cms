import { chromium } from "@playwright/test";
import { join } from "node:path";
import { LIVE, recordingDir, replayContext, hasRecording } from "./record";
const [selectorsJson, ...paths] = process.argv.slice(2);
const selectors = JSON.parse(selectorsJson!) as Record<string, string>;
const browser = await chromium.launch({ headless: true });
try {
  for (const path of paths) {
    const dir = recordingDir(join(import.meta.dir, "../../.data/fidelity/live"), path);
    if (!hasRecording(dir)) { console.log("NOT RECORDED", path); continue; }
    const context = await replayContext(browser, dir);
    const page = await context.newPage();
    await page.goto(LIVE + path, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForTimeout(2500);
    const found = await page.evaluate((selectors) => {
      const describe = (el: Element) => { const r = el.getBoundingClientRect(); return `${el.tagName.toLowerCase()}.${(el.getAttribute("class") ?? "").split(/\s+/).slice(0, 4).join(".")} x=${Math.round(r.left)} y=${Math.round(r.top + scrollY)} w=${Math.round(r.width)} h=${Math.round(r.height)} "${(el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 60)}"`; };
      return Object.entries(selectors).map(([name, selector]) => `${name}: ${[...document.querySelectorAll(selector)].filter((el) => el.getBoundingClientRect().height > 0).map(describe).join(" | ") || "(none)"}`).join("\n");
    }, selectors);
    console.log("=== " + path + "\n" + found);
    await context.close();
  }
} finally { await browser.close(); }
