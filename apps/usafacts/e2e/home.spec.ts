import { execFileSync } from "node:child_process";
import { e2eDatabase, expect, openEditor, test } from "@cms/e2e";
import type { Page } from "@playwright/test";

// A basic page's shell and the components of the home and topic pages, on invented content (SHELL-5, HOME-1, HOME-3,
// REL-3, QUIET-3).
const PATH = "/lagoon";

/** Every request the page makes from now on, by address. */
function requests(page: Page): string[] {
  const seen: string[] = [];
  page.on("request", (request) => void seen.push(request.url()));
  return seen;
}

// The pages are made once for the file, which runs its tests in order in one worker.
test.describe.configure({ mode: "serial" });
let made = false;
const ready = (project: string) => {
  if (!made) execFileSync("bun", ["e2e/home-fixture.ts", e2eDatabase("usafacts", project)], { cwd: process.cwd(), stdio: "pipe" });
  made = true;
};

test("SHELL-5, HOME-3: a basic page draws its blocks on the layout grid, each grid item in the columns it names for the width", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(PATH);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lagoons");
  await expect(page.getByText("Shallow water behind a reef or a bar of sand.")).toBeVisible();
  const trail = page.getByRole("navigation", { name: "Breadcrumb" });
  await expect(trail.getByRole("link")).toHaveText(["Coasts"]);
  await expect(trail.getByRole("listitem")).toHaveText(["Coasts", "Lagoons"]);
  const left = page.getByText("The left half");
  const right = page.getByText("The right half");
  let [a, b] = [(await left.boundingBox())!, (await right.boundingBox())!];
  expect(b.x).toBeGreaterThanOrEqual(a.x + a.width);
  expect(Math.abs(b.y - a.y)).toBeLessThan(2);

  await page.setViewportSize({ width: 390, height: 900 });
  [a, b] = [(await left.boundingBox())!, (await right.boundingBox())!];
  expect(b.y).toBeGreaterThanOrEqual(a.y + a.height - 1);
  expect(Math.abs(b.x - a.x)).toBeLessThan(2);
});

test("HOME-3: the arrow carousel steps a page at a time, the dot carousel goes to the slide its dot names, and the autoplay carousel moves on by itself", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(PATH);
  const facts = page.locator(".uf-arrow-carousel");
  await facts.scrollIntoViewIfNeeded();
  await expect(facts.getByText("Lagoon fact 3")).toBeInViewport();
  await expect(facts.getByText("Lagoon fact 4")).not.toBeInViewport();
  const next = facts.getByRole("button", { name: "Next slides" });
  await expect(async () => {
    await next.click({ timeout: 1000 });
    await expect(facts.getByText("Lagoon fact 5")).toBeInViewport({ timeout: 1000 });
  }).toPass();
  await expect(next).toBeDisabled();
  await expect(facts.getByText("Lagoon fact 1")).not.toBeInViewport();

  const dots = page.locator(".uf-dot-carousel");
  await dots.scrollIntoViewIfNeeded();
  await expect(dots.getByText("First slide")).toBeInViewport();
  await expect(async () => {
    await dots.getByRole("button", { name: "Go to slide 3" }).click({ timeout: 1000 });
    await expect(dots.getByText("Third slide")).toBeInViewport({ timeout: 1000 });
  }).toPass();
  await expect(dots.getByRole("button", { name: "Go to slide 3" })).toHaveAttribute("aria-current", "true");
  await expect(dots.getByText("First slide")).not.toBeInViewport();

  const auto = page.locator(".uf-autoplay-carousel");
  await auto.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  await expect(auto.getByText("Noon")).toBeInViewport({ timeout: 5000 });
  await expect(auto.getByText("Morning")).not.toBeInViewport();

  // On a phone, the arrow carousel shows one slide with the next peeking in.
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(PATH);
  await facts.scrollIntoViewIfNeeded();
  const [first, second] = [(await facts.getByText("Lagoon fact 1").boundingBox())!, (await facts.getByText("Lagoon fact 2").boundingBox())!];
  expect(second.x).toBeGreaterThan(first.x + first.width);
  expect(second.x).toBeLessThan(390);
});

test("HOME-3: an autoplay carousel doesn't move by itself for a reader who asked for less motion", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(PATH);
  const auto = page.locator(".uf-autoplay-carousel");
  await auto.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  await page.waitForTimeout(2500);
  await expect(auto.getByText("Morning")).toBeInViewport();
  await expect(auto.getByText("Noon")).not.toBeInViewport();
});

test.describe("with no script", () => {
  test.use({ javaScriptEnabled: false });
  test("HOME-3, COMP-2: a carousel's slides are all on the page, in a row that scrolls sideways", async ({ page }, testInfo) => {
    ready(testInfo.project.name);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(PATH);
    const track = page.locator(".uf-arrow-carousel .uf-carousel-track");
    await expect(track.locator(".uf-basic-card")).toHaveCount(5);
    expect(await track.evaluate((element) => [getComputedStyle(element).overflowX, element.scrollWidth > element.clientWidth])).toEqual(["auto", true]);
  });
});

test("REL-3: a spotlight and the fast facts read their pages through their references", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(PATH);
  const spotlight = page.locator(".uf-spotlight-link");
  await expect(spotlight).toHaveAttribute("href", "/articles/lagoons-silt");
  await expect(spotlight.getByRole("heading", { level: 3 })).toHaveText("Why lagoons silt up");
  await expect(spotlight).toContainText("Rivers carry sand in faster than the tide takes it out.");
  await expect(spotlight).toContainText("Silt by year");

  const facts = page.getByRole("region", { name: "Lagoon facts" });
  // The facts a reader is told about; the row's sizer, a hidden copy of the titles, isn't one of them.
  const shown = facts.locator('[aria-live="polite"]');
  await expect(shown.getByText("The lagoon is 12 meters deep at its center.")).toBeVisible();
  await expect(facts.getByRole("link", { name: "See the data" })).toHaveAttribute("href", "/answers/lagoon/depth");
  await expect(async () => {
    await facts.getByRole("button", { name: "Next fact" }).click({ timeout: 1000 });
    await expect(shown.getByText("The lagoon's water is half as salty as the sea.")).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(facts.getByRole("link", { name: "Read about salt" })).toHaveAttribute("href", "/answers/lagoon/salt");
});

test("ANIM-5: a step moves the facts by top, left and opacity and brings the link in late; on a phone they slide; with less motion nothing moves", async ({ browser }, testInfo) => {
  ready(testInfo.project.name);
  const moving = async (width: number, reducedMotion: "reduce" | "no-preference") => {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion });
    try {
      const page = await context.newPage();
      await page.goto(PATH);
      const facts = page.getByRole("region", { name: "Lagoon facts" });
      if (width >= 1000) await expect(facts.locator('[aria-live="polite"]')).toHaveAttribute("data-placed", "");
      // Pressed until the island has taken the step: what that press set moving.
      let read: string[] = [];
      await expect(async () => {
        await facts.getByRole("button", { name: "Next fact" }).locator("visible=true").first().click({ timeout: 1000 });
        read = await facts.evaluate((section) =>
          section.querySelector("[data-went]")
            ? section
                .getAnimations({ subtree: true })
                .filter((animation) => !(animation.effect as KeyframeEffect).target!.closest("button"))
                .map((animation) => {
                  const timing = animation.effect!.getTiming();
                  return `${(animation as CSSTransition).transitionProperty ?? (animation as CSSAnimation).animationName} ${timing.duration}${timing.delay ? ` +${timing.delay}` : ""}`;
                })
                .filter((each, at, all) => all.indexOf(each) === at)
                .sort()
            : null,
        ) ?? [];
        expect(read.length).toBeGreaterThan(0);
      }).toPass();
      return read;
    } finally {
      await context.close();
    }
  };
  expect(await moving(1280, "no-preference")).toEqual(expect.arrayContaining(["top 300", "left 300", "opacity 300", "opacity 150", "translate 150", "opacity 300 +500", "translate 300 +500"]));
  expect(await moving(390, "no-preference")).toEqual(expect.arrayContaining(["uf-ac-in 500", "uf-ac-out 300"]));
  for (const width of [1280, 390]) expect(await moving(width, "reduce")).toEqual(["background-color 300"]);

  // On a phone a step shows only the fact that comes in and the one that goes: the others stay hidden throughout.
  const context = await browser.newContext({ viewport: { width: 390, height: 900 } });
  try {
    const page = await context.newPage();
    await page.goto(PATH);
    const facts = page.getByRole("region", { name: "Lagoon facts" });
    const next = facts.getByRole("button", { name: "Next fact" }).locator("visible=true").first();
    // How many facts show at any moment of a step, sampled every 50 ms for 600 ms; nothing if the island hasn't taken it.
    const step = async () => {
      await next.click({ timeout: 1000 });
      return facts.evaluate(async (section) => {
        if (!section.querySelector("[data-went]")) return undefined;
        const seen = new Set<number>();
        const slides = [...section.querySelectorAll('[aria-live="polite"] > *')];
        for (let sample = 0; sample < 12; sample++) {
          slides.forEach((slide, at) => {
            if (Number(getComputedStyle(slide).opacity) > 0) seen.add(at);
          });
          await new Promise((resolve) => setTimeout(resolve, 50));
        }
        return seen.size;
      });
    };
    let first: number | undefined;
    await expect(async () => {
      first = await step();
      expect(first).toBeDefined();
    }).toPass();
    expect(first).toBeLessThanOrEqual(2);
    expect(await step()).toBeLessThanOrEqual(2);
  } finally {
    await context.close();
  }
});

test("HOME-1: Jump to lists the page's section headings and goes to the one chosen", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.goto(PATH);
  const jump = page.locator(".uf-jump-to");
  await jump.getByText("Jump to").click();
  await expect(jump.getByRole("link")).toHaveText(["Currents", "Tides"]);
  await jump.getByRole("link", { name: "Tides" }).click();
  const id = await page.getByRole("heading", { name: "Tides" }).getAttribute("id");
  expect(id).toBeTruthy();
  await expect(page).toHaveURL(new RegExp(`#${id}$`));
});

test("QUIET-3: a video that opens over the page asks its host for nothing until the reader asks for it, then plays in YouTube's no-cookie player", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  const sent = requests(page);
  await page.route(/youtube(-nocookie)?\.com|ytimg/, (route) => route.fulfill({ contentType: "text/html", body: "<p>player</p>" }));
  await page.route(/cdn\.usafacts\.org/, (route) => route.fulfill({ contentType: "image/svg+xml", body: "<svg xmlns='http://www.w3.org/2000/svg' width='4' height='4'/>" }));
  await page.goto(PATH);
  await page.waitForLoadState("networkidle");
  expect(sent.filter((address) => /youtube(-nocookie)?\.com|ytimg/.test(address))).toEqual([]);
  const film = page.getByRole("dialog", { name: "A lagoon in a minute" });
  await expect(async () => {
    await page.getByRole("button", { name: "Watch the lagoon" }).click({ timeout: 1000 });
    await expect(film).toBeVisible({ timeout: 1000 });
  }).toPass();
  // MATCH-8: as live, it opens on the video's splash; the player is asked for only once play is pressed.
  await expect(film).toContainText("How the water moves.");
  expect(sent.filter((address) => /youtube(-nocookie)?\.com/.test(address))).toEqual([]);
  await film.getByRole("button", { name: "Play video: A lagoon in a minute" }).click();
  await expect(film.locator("iframe")).toHaveAttribute("src", /^https:\/\/www\.youtube-nocookie\.com\/embed\/abcdefghijk\?autoplay=1/);
  await film.getByRole("button", { name: "Close video" }).click();
  await expect(film.locator("iframe")).toHaveCount(0);
  await expect(film).toBeVisible();
  // A press outside the card closes it, as live; so does Escape.
  await page.mouse.click(4, 4);
  await expect(film).toBeHidden();
  await page.getByRole("button", { name: "Watch the lagoon" }).click();
  await expect(film).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(film).toBeHidden();
  await expect(film.locator("iframe")).toHaveCount(0);

  await page.getByRole("button", { name: "Hide" }).click();
  await expect(page.getByRole("button", { name: "Watch the lagoon" })).toBeHidden();
});

test("AUTHOR-1: a topic page's header is typed into on the canvas", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  const frame = await openEditor(page, `m${"5".padStart(31, "0")}`, { fresh: true });
  const title = frame.locator(".uf-basic-header-title");
  await title.click();
  await expect(title).toHaveAttribute("contenteditable", "plaintext-only");
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Lagoons and bays");
  await page.keyboard.press("Enter");
  await expect(title).toHaveText("Lagoons and bays");
  await expect(frame.getByText("Lagoon fact 1")).toBeVisible();
});

test("SMALL-14: a site that declares no dark scheme is previewed light, with no scheme control and no Preview in dark", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.emulateMedia({ colorScheme: "dark" });
  await openEditor(page, `m${"5".padStart(31, "0")}`, { fresh: true });
  await expect(page.getByRole("radiogroup", { name: "Preview color scheme" })).toHaveCount(0);
  await expect(page.locator(".cms-device")).toHaveAttribute("data-scheme", "light");
  const palette = page.getByRole("dialog", { name: "Commands" });
  await page.keyboard.press("ControlOrMeta+k");
  // Undo is always offered: the list is there, and has no scheme in it.
  await palette.getByRole("combobox", { name: "Search commands" }).fill("undo");
  await expect(palette.getByRole("option", { name: /Undo/ })).toBeVisible();
  await palette.getByRole("combobox", { name: "Search commands" }).fill("preview in");
  await expect(palette.getByRole("option", { name: /Preview in (dark|light)/ })).toHaveCount(0);
});
