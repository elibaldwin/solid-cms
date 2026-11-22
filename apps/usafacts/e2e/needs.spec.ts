import { execFileSync } from "node:child_process";
import { e2eDatabase, expect, test } from "@cms/e2e";

// NEEDS-3: a placeholder shows the data its component received in the editor, and shows it anew when a referenced
// entry is published with a new value. A reader sees no placeholder (COVER-3).
const database = (project: string) => e2eDatabase("usafacts", project);
const fixture = (project: string, ...rest: string[]) => execFileSync("bun", ["e2e/needs-fixture.ts", database(project), ...rest], { cwd: process.cwd(), stdio: "pipe" });

test("NEEDS-3: in the editor, placeholders list their projections and query results, and follow a referenced entry's new value", async ({ page }, testInfo) => {
  fixture(testInfo.project.name);
  await page.goto("/answers/rain/cook");
  await expect(page.locator(".cms-placeholder")).toHaveCount(0);

  // The editor's preview shows each placeholder's data. The newsletter's configuration is published with a new title
  // first: the preview shows the new one.
  fixture(testInfo.project.name, "rename");
  await page.goto("/admin");
  await page.getByRole("link", { name: /Rain in \/answers\/rain\/cook/ }).first().click();
  const frame = () => page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;
  await expect.poll(() => page.frames().some((candidate) => candidate.url().includes("/admin/preview"))).toBe(true);
  await expect(frame().locator('[data-component="Location Picker Title"] dd[data-prop="siblings"]')).toHaveText("2 found: /answers/rain/cook, /answers/rain/smallville");
  await expect(frame().locator('[data-component="Location Picker Title"] dd[data-prop="top"]')).toHaveText("1 found: /answers/rain/cook");
  await expect(frame().locator('[data-component="Inline Newsletter"] dd[data-prop="emailList"]')).toContainText("The storm letter");
});
