import { execFileSync } from "node:child_process";
import { e2eDatabase, expect, test } from "@cms/e2e";

// NEEDS-3: a component shows the data a nested reference gave it, and shows it anew when the referenced entry is
// published with a new value: on the published page, and in the editor. A reader sees no placeholder (COVER-3).
const database = (project: string) => e2eDatabase("usafacts", project);
const fixture = (project: string, ...rest: string[]) => execFileSync("bun", ["e2e/needs-fixture.ts", database(project), ...rest], { cwd: process.cwd(), stdio: "pipe" });

test("NEEDS-3: a published answer page and the editor's preview follow a newsletter configuration's new title", async ({ page, request }, testInfo) => {
  fixture(testInfo.project.name);
  await page.goto("/answers/rain/cook");
  await expect(page.locator(".cms-placeholder")).toHaveCount(0);
  await expect(page.locator(".uf-nl-inline .uf-nl-title")).toHaveText("The rain letter");

  // The newsletter's configuration is published with a new title: the page that reads it shows the new one.
  fixture(testInfo.project.name, "rename");
  await expect.poll(async () => (await request.get("/answers/rain/cook")).text(), { timeout: 10_000 }).toContain("The storm letter");

  // The editor's preview shows the same.
  await page.goto("/admin");
  await page.getByRole("link", { name: /Rain in \/answers\/rain\/cook/ }).first().click();
  const frame = () => page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;
  await expect.poll(() => page.frames().some((candidate) => candidate.url().includes("/admin/preview"))).toBe(true);
  await expect(frame().locator(".uf-nl-inline .uf-nl-title")).toHaveText("The storm letter");
});
