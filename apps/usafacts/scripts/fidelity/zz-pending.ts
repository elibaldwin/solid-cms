import { chromium } from "@playwright/test";
import { join } from "node:path";
import { LIVE, recordingDir, replayContext } from "./record";
const path = process.argv[2]!;
const dir = recordingDir(join(import.meta.dir, "../../.data/fidelity/live"), path);
const browser = await chromium.launch({ headless: true });
try {
  const context = await replayContext(browser, dir);
  const pending = new Map<unknown, string>();
  const log: string[] = [];
  context.on("request", (r) => { pending.set(r, r.resourceType() + " " + r.url().slice(0, 140)); if (r.resourceType() === "document") log.push("doc " + r.url()); });
  context.on("requestfinished", (r) => pending.delete(r));
  context.on("requestfailed", (r) => { log.push("failed " + r.url().slice(0, 120) + " " + r.failure()?.errorText); pending.delete(r); });
  const page = await context.newPage();
  const res = await page.goto(LIVE + path, { waitUntil: "commit", timeout: 20000 }).catch((e) => String(e).slice(0, 200));
  await page.waitForTimeout(8000);
  console.log("GOTO", typeof res === "string" ? res : res?.status());
  console.log("PENDING\n" + [...pending.values()].join("\n"));
  console.log("LOG\n" + log.join("\n"));
  await context.close();
} finally { await browser.close(); }
