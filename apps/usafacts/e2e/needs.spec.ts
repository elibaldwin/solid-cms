import { execFileSync } from "node:child_process";
import { expect, test } from "../../reference/e2e/fixtures";

// NEEDS-3: a placeholder shows the data its component received, in production and in the editor, and shows it anew
// when a referenced entry is published with a new value.
const database = (project: string) => `${process.env.CMS_TEST_SERVER ?? "postgres://cms:cms@localhost:54329"}/cms_usafacts_e2e_${project}`;
const fixture = (project: string, ...rest: string[]) => execFileSync("bun", ["e2e/needs-fixture.ts", database(project), ...rest], { cwd: process.cwd(), stdio: "pipe" });

test("NEEDS-3: placeholders list their projections and query results, and follow a referenced entry's new value", async ({ page, request }, testInfo) => {
  fixture(testInfo.project.name);
  await page.goto("/answers/rain/cook");
  const picker = page.locator('[data-component="Location Picker Title"]');
  await expect(picker.locator('dd[data-prop="siblings"]')).toHaveText("2 found: /answers/rain/cook, /answers/rain/smallville");
  await expect(picker.locator('dd[data-prop="top"]')).toHaveText("1 found: /answers/rain/cook");
  const newsletter = page.locator('[data-component="Inline Newsletter"] dd[data-prop="emailList"]');
  await expect(newsletter).toContainText("The rain letter");

  // The newsletter's configuration is published with a new title: the page that reads it shows the new one.
  fixture(testInfo.project.name, "rename");
  await expect.poll(async () => (await request.get("/answers/rain/cook")).text(), { timeout: 10_000 }).toContain("The storm letter");

  // The editor's preview shows the same data.
  await page.goto("/admin");
  await page.getByRole("link", { name: /Rain in \/answers\/rain\/cook/ }).first().click();
  const frame = () => page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;
  await expect.poll(() => page.frames().some((candidate) => candidate.url().includes("/admin/preview"))).toBe(true);
  await expect(frame().locator('[data-component="Location Picker Title"] dd[data-prop="siblings"]')).toHaveText("2 found: /answers/rain/cook, /answers/rain/smallville");
  await expect(frame().locator('[data-component="Inline Newsletter"] dd[data-prop="emailList"]')).toContainText("The storm letter");
});
