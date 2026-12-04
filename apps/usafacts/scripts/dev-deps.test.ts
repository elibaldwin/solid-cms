import { expect, test } from "bun:test";
import { createCms } from "@cms/core/server";
import { createPostgresDb } from "@cms/core/postgres";
import { coldStart } from "@cms/e2e/cold";
import { join } from "node:path";
import config from "../cms.config";
import { toolPort } from "./production";

const app = join(import.meta.dir, "..");
const id = (n: number) => `d${String(n).padStart(31, "0")}`;

// Invented: an answer page with a chart whose data it holds.
async function chartPage(database: string) {
  const db = createPostgresDb(database, { max: 2 });
  try {
    const cms = createCms({ config, db });
    const put = async (type: string, n: number, data: Record<string, unknown>) => {
      await cms.create(type, data, { id: id(n) });
      await cms.publish(id(n));
    };
    await put("category", 1, { name: "Harbors", url: "/topics/harbors" });
    await put("question", 2, { shortName: "Harbor tides", question: "How do the harbor's tides change?", category: id(1) });
    const data = { data: [{ Month: "January", Height: "4.1" }, { Month: "February", Height: "3.8" }] };
    await put("answer-page", 3, {
      title: "How do the tides change in Port Wren?",
      path: "/answers/harbor-tides/port-wren",
      question: id(2),
      category: id(1),
      blocks: [{ id: "wrap", type: "Chart wrapper", props: { title: "Tide heights by month" }, slots: { children: [{ id: "live", type: "FlourishLive", props: { json: { template: "@flourish/line-bar-pie", version: "1", data } } }] } }],
    });
  } finally {
    await db.close();
  }
}

test("OPTDEP-1: a dev server started on an empty dependency cache answers a page with a chart, the editor and its preview with no 504, and optimizes no dependency again", async () => {
  const result = await coldStart({
    app,
    port: toolPort(4692),
    env: { FLOURISH_API_KEY: "" },
    prepare: chartPage,
    async visit(context) {
      // No other host is asked: each answers a stand-in.
      await context.route(/^https?:\/\/(?!localhost[:/])/, (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Stand-in</title>" }));
      // The chart drawn as with the key, which the server, without one, doesn't write: it loads Flourish's library.
      await context.addInitScript(() => {
        new MutationObserver(() => {
          for (const skeleton of document.querySelectorAll(".uf-chart-skeleton:not([data-flourish-key])")) skeleton.setAttribute("data-flourish-key", "invented-key");
        }).observe(document, { childList: true, subtree: true });
      });
      const page = await context.newPage();
      const library = page.waitForRequest((request) => request.url().includes("live-api"), { timeout: 30_000 });
      await page.goto("/answers/harbor-tides/port-wren");
      await library;
      await context.request.post("/admin/login", { form: { username: "admin", password: "admin" }, maxRedirects: 0 });
      await page.goto(`/admin/pages/${id(3)}`);
      await page.getByRole("treeitem").first().waitFor({ timeout: 30_000 });
      const preview = page.frameLocator('iframe[src*="/admin/preview"]');
      await preview.locator(".uf-chart").first().waitFor({ timeout: 30_000 });
    },
  });
  expect(result).toEqual({ outdated: [], late: [] });
}, 120_000);
