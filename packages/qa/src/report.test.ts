import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renderReport, writeReport } from "./report";
import { openStore } from "./store";
import type { Comment, Context, Flow } from "./types";

const context: Context = {
  app: "news",
  url: "http://localhost:4200/admin/pages/home",
  title: "Home",
  screen: { name: "page", params: { id: "home" } },
  element: { selector: '[data-block-id="b1"]', text: "Hero", box: { x: 0, y: 0, width: 10, height: 10 }, marks: [] },
  viewport: { width: 1280, height: 720, devicePixelRatio: 2, scrollX: 0, scrollY: 0 },
  scheme: { prefers: "dark", colorScheme: "dark" },
  userAgent: "test",
  time: "2026-11-20T10:00:00.000Z",
  logs: [{ level: "error", message: "Boom", at: "2026-11-20T10:00:00.000Z" }],
};
const flows: Flow[] = [
  { id: "create", app: "news", title: "Create a page", start: "/admin", steps: ["Make one."] },
  { id: "cart", app: "store", title: "Fill the cart", start: "/", steps: ["Add two."] },
];
const comment = (id: string, change: Partial<Comment>): Comment => ({ id, app: "news", flow: null, kind: "bug", text: id, images: [], context, createdAt: context.time, updatedAt: context.time, history: [], ...change });

test("QA-5: groups by app, then flow, then kind and severity, each comment with its context", () => {
  const report = renderReport(1, [
    comment("idea-on-create", { kind: "idea", flow: "create" }),
    comment("low-bug-on-create", { severity: "low", flow: "create" }),
    comment("loose-note", {}),
    comment("high-bug-on-create", { severity: "high", flow: "create", images: ["high-bug-on-create-0.png"] }),
    comment("store-question", { app: "store", kind: "question", flow: "cart" }),
  ], flows);
  const headings = report.split("\n").filter((line) => line.startsWith("#") || /^\*\*\d+\.\*\*/.test(line));
  expect(headings).toEqual([
    "# QA round 1",
    "## news",
    "### Create a page",
    "#### Bug · high",
    "**1.** high-bug-on-create",
    "#### Bug · low",
    "**2.** low-bug-on-create",
    "#### Idea · no severity",
    "**3.** idea-on-create",
    "### No flow",
    "#### Bug · no severity",
    "**1.** loose-note",
    "## store",
    "### Fill the cart",
    "#### Question · no severity",
    "**1.** store-question",
  ]);
  expect(report).toContain("- URL: <http://localhost:4200/admin/pages/home>");
  expect(report).toContain("- Screen: page, id home");
  expect(report).toContain('- Element: `[data-block-id="b1"]` ("Hero")');
  expect(report).toContain("- Viewport: 1280×720 at 2x; scheme dark (the system prefers dark)");
  expect(report).toContain("  error: Boom");
  expect(report).toContain("![high-bug-on-create-0.png](images/high-bug-on-create-0.png)");
});

test("QA-5: is written into the round's directory", async () => {
  const dir = mkdtempSync(join(tmpdir(), "qa-report-"));
  try {
    writeFileSync(join(dir, "flows.json"), JSON.stringify({ flows }));
    await openStore(join(dir, "round-2")).add({ app: "news", flow: "create", kind: "ux", text: "Hard to find", context });
    const path = await writeReport(dir, 2);
    expect(path).toBe(join(dir, "round-2", "report.md"));
    expect(readFileSync(path, "utf8")).toContain("### Create a page\n\n#### UX · no severity\n\n**1.** Hard to find");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
