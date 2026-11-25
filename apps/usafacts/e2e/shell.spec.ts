import { execFileSync } from "node:child_process";
import { e2eDatabase, expect, test } from "@cms/e2e";

// SHELL-2: an answer page's shell draws what isn't a block, from the page's fields and its queries, in one read.
// One after another: both make the same invented content.
test.describe.configure({ mode: "serial" });
test("SHELL-2: an answer page has its banner and trail, its update status beside it, its sources, and the guides that include it", async ({ page }, testInfo) => {
  execFileSync("bun", ["e2e/shell-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
  await page.goto("/answers/tide/port-wren");
  const banner = page.locator(".uf-banner");
  await expect(banner).toHaveAttribute("data-theme", "green");
  await expect(banner.getByRole("heading", { level: 1 })).toHaveAccessibleName("How high is the tide in Port Wren?");
  await expect(banner.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link")).toHaveText(["Tides", "The coast"]);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);

  // The first update status stands beside the page on a wide screen, and the Spacer after it is left out.
  const status = page.locator(".uf-status").first();
  await expect(status).toContainText("Updated Mar. 2, 2026");
  await expect(status).toContainText("Refreshed weekly");
  await page.setViewportSize({ width: 1280, height: 900 });
  const [asideBox, numberBox] = [await status.boundingBox(), await page.locator(".uf-big-number").boundingBox()];
  expect(asideBox!.x + asideBox!.width).toBeLessThan(numberBox!.x);
  await expect(page.locator('.uf-spacer[data-size="XL"]')).toBeHidden();
  await expect(page.locator(".uf-big-number-value")).toHaveText("4.2m");

  const sources = page.getByRole("region", { name: "Sources", exact: true });
  await expect(sources.getByRole("link", { name: "Bureau of Tides" })).toHaveAttribute("href", "https://tides.example.org");
  await expect(sources).toContainText("Harbor gauges");
  await expect(sources).toContainText("Gauge readings, averaged by day.");
  await expect(page.getByRole("navigation", { name: "Appears in" }).getByRole("link")).toContainText("A guide to the coast");
});

test("SHELL-2: with the parent guides setting off, as the live site has its flag, an answer page draws no Appears in and no guide in its trail @prod", async ({ page }, testInfo) => {
  execFileSync("bun", ["e2e/shell-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
  await page.goto("/answers/tide/port-wren");
  await expect(page.locator(".uf-banner").getByRole("navigation", { name: "Breadcrumb" }).getByRole("link")).toHaveText(["Tides"]);
  await expect(page.getByRole("region", { name: "Sources", exact: true })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Appears in" })).toHaveCount(0);
});

test("QUIET-3: the footer's and the header's sign-up forms are drawn as the live ones, send nothing, and say sign-up is off", async ({ page }, testInfo) => {
  execFileSync("bun", ["e2e/shell-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/answers/tide/port-wren");
  const sent: string[] = [];
  page.on("request", (request) => void (request.method() !== "GET" && sent.push(request.url())));
  const footer = page.locator("footer");
  await footer.getByRole("textbox", { name: "Email" }).fill("reader@example.org");
  await footer.getByRole("button", { name: "Sign up for newsletter" }).click();
  await expect(footer.getByText("Sign-up is off in this demo. Nothing was sent.")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.locator("header").getByRole("button", { name: "Subscribe" }).click();
  const sheet = page.getByRole("dialog", { name: "Subscribe" });
  await expect(sheet.getByRole("textbox", { name: "Email" })).toBeVisible();
  await sheet.getByRole("button", { name: "Sign up for newsletter" }).click();
  await expect(sheet.getByText("Sign-up is off in this demo. Nothing was sent.")).toBeVisible();
  expect(sent).toEqual([]);
  expect(new URL(page.url()).pathname).toBe("/answers/tide/port-wren");
});

test("PICK-1: the place in an answer page's title lists the other places the question is answered for, by kind, and goes to the one chosen", async ({ page }, testInfo) => {
  execFileSync("bun", ["e2e/shell-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
  await page.goto("/answers/tide/port-wren");
  const title = page.getByRole("heading", { level: 1 });
  await title.getByRole("button", { name: /^Choose/ }).click();
  const places = title.getByRole("navigation", { name: "Choose a location" });
  await expect(places.locator("summary", { hasText: /^State$/ })).toBeVisible();
  await expect(places.getByRole("link")).toHaveText(["Gull Bay", "Port Wren"]);
  await places.getByRole("link", { name: "Gull Bay" }).click();
  await expect(page).toHaveURL(/\/answers\/tide\/gull-bay$/);
});
