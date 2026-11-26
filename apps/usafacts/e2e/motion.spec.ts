import { execFileSync } from "node:child_process";
import { e2eDatabase, expect, test } from "@cms/e2e";
import type { Locator, Page } from "@playwright/test";

// ANIM-1 to ANIM-3: each kind of modal surface opens and closes with live's motion, by CSS, and where the browser
// can't keep a closing dialog drawn the polyfill holds the close (forced on here, since Chrome needs none).
test.describe.configure({ mode: "serial" });
const PICKER_PAGE = "/answers/how-deep-is-the-snow/county/cook-county-il";
let made = "";
const fixtures = (project: string) => {
  if (made === project) return;
  for (const name of ["places-fixture", "lists-fixture"]) execFileSync("bun", [`e2e/${name}.ts`, e2eDatabase("usafacts", project)], { cwd: process.cwd(), stdio: "pipe" });
  made = project;
};

interface Motion {
  prop: string;
  pseudo: string | null;
  duration: number;
  easing: string;
  from: string;
  to: string;
}
/** The transitions running on a surface and its backdrop now: what the browser made of what the CSS declares. */
const motionOf = (surface: Locator): Promise<Motion[]> =>
  surface.evaluate((element) =>
    document
      .getAnimations()
      .filter((animation) => (animation.effect as KeyframeEffect | null)?.target === element)
      .map((animation) => {
        const effect = animation.effect as KeyframeEffect;
        const prop = (animation as CSSTransition).transitionProperty;
        const frames = effect.getKeyframes();
        const timing = effect.getTiming();
        const value = (frame: ComputedKeyframe | undefined) => String((frame as Record<string, unknown> | undefined)?.[prop] ?? "");
        return { prop, pseudo: effect.pseudoElement, duration: Number(timing.duration), easing: timing.easing !== "linear" ? String(timing.easing) : String(frames[0]?.easing), from: value(frames[0]), to: value(frames.at(-1)) };
      })
      .filter((motion) => motion.prop === "translate" || motion.prop === "opacity"),
  );
const settled = (surface: Locator) => surface.evaluate((element) => Promise.all(document.getAnimations().filter((each) => (each.effect as KeyframeEffect | null)?.target === element).map((each) => each.finished)));
const pick = (motions: Motion[], prop: string, pseudo: string | null = null) => motions.find((each) => each.prop === prop && each.pseudo === pseudo);

interface Kind {
  name: string;
  width: number;
  path: string;
  open: (page: Page) => Promise<void>;
  surface: (page: Page) => Locator;
  close: (page: Page) => Promise<void>;
  /** Where it comes from and goes to: the translate away from rest, and whether it fades. */
  away?: RegExp;
  fades: boolean;
  time: number;
  closeEase: string;
  /** Live's SEO modal opens with Tailwind's ease-out, and its backdrop eases that way both ways. */
  openEase?: string;
  popover?: boolean;
}
const kinds: Kind[] = [
  {
    name: "a title's picker (live's SEO side panel, from the left, fading)",
    width: 1280,
    path: PICKER_PAGE,
    open: (page) => page.getByRole("heading", { level: 1 }).getByRole("button", { name: "Choose a location" }).click(),
    surface: (page) => page.locator("dialog.uf-picker-sheet[data-motion='seo']"),
    close: (page) => page.keyboard.press("Escape"),
    away: /^-100%( 0(px)?)?$/,
    fades: true,
    time: 300,
    closeEase: "cubic-bezier(0.4, 0, 1, 1)",
    openEase: "cubic-bezier(0, 0, 0.2, 1)",
  },
  {
    name: "the location card's panel (live's side panel, from the left)",
    width: 1280,
    path: PICKER_PAGE,
    open: (page) => page.getByRole("button", { name: "Find new location" }).click(),
    surface: (page) => page.locator(".uf-picker-card dialog"),
    close: (page) => page.locator(".uf-picker-card dialog").getByRole("button", { name: "Close" }).click(),
    away: /^-100%( 0(px)?)?$/,
    fades: false,
    time: 300,
    closeEase: "ease-out",
  },
  {
    name: "the location card's panel on a phone (a side panel: from the foot)",
    width: 390,
    path: PICKER_PAGE,
    open: (page) => page.getByRole("button", { name: "Find new location" }).click(),
    surface: (page) => page.locator(".uf-picker-card dialog"),
    close: (page) => page.locator(".uf-picker-card dialog").getByRole("button", { name: "Back" }).click(),
    away: /^0(px)? 100%$/,
    fades: false,
    time: 300,
    closeEase: "ease-out",
  },
  {
    name: "the phone menu (live's full-left: across at every width)",
    width: 390,
    path: PICKER_PAGE,
    open: (page) => page.locator("header").getByRole("button", { name: /menu/i }).first().click(),
    surface: (page) => page.locator("#uf-menu-sheet"),
    close: (page) => page.keyboard.press("Escape"),
    away: /^-100%( 0(px)?)?$/,
    fades: false,
    time: 300,
    closeEase: "ease-out",
  },
  {
    name: "the search (live's floating modal: it fades in place from lg)",
    width: 1280,
    path: PICKER_PAGE,
    open: (page) => page.locator("header").getByRole("button", { name: "Search" }).first().click(),
    surface: (page) => page.locator("dialog.uf-search-dialog"),
    close: (page) => page.keyboard.press("Escape"),
    fades: true,
    time: 300,
    closeEase: "ease-out",
  },
  {
    name: "the brand articles' sheet, a popover (live's side panel, from the right)",
    width: 1280,
    path: "/all-about-tides",
    open: (page) => page.locator(".uf-brand").getByRole("button", { name: "See every brief" }).click(),
    surface: (page) => page.locator(".uf-sheet"),
    close: (page) => page.locator(".uf-sheet").getByRole("button", { name: "Close" }).click(),
    away: /^100%( 0(px)?)?$/,
    fades: false,
    time: 300,
    closeEase: "ease-out",
    popover: true,
  },
];

for (const polyfill of [false, true]) {
  test.describe(polyfill ? "with the closing polyfill" : "closing by CSS", () => {
    test.use({ javaScriptEnabled: true });
    for (const kind of kinds) {
      test(`ANIM-1, ANIM-2, ANIM-3: ${kind.name} opens and closes with live's motion and ends closed`, { tag: "@smoke" }, async ({ page }, testInfo) => {
        fixtures(testInfo.project.name);
        await page.addInitScript((forced) => ((window as { ufMotionPolyfill?: boolean }).ufMotionPolyfill = forced), polyfill);
        await page.setViewportSize({ width: kind.width, height: 900 });
        await page.goto(kind.path);
        const surface = kind.surface(page);
        await kind.open(page);
        const opening = await motionOf(surface);
        const check = (motions: Motion[], closing: boolean) => {
          const translate = pick(motions, "translate");
          if (kind.away) expect(translate, "translate").toMatchObject({ duration: kind.time, easing: closing ? kind.closeEase : (kind.openEase ?? "ease-out") });
          if (kind.away) expect(closing ? translate!.to : translate!.from).toMatch(kind.away);
          else expect(translate).toBeUndefined();
          const fade = pick(motions, "opacity");
          if (kind.fades) expect(fade, "opacity").toMatchObject({ duration: kind.time, from: closing ? "1" : "0", to: closing ? "0" : "1" });
          else expect(fade).toBeUndefined();
          expect(pick(motions, "opacity", "::backdrop"), "the backdrop").toMatchObject({ duration: kind.time, easing: kind.openEase ?? "ease-out", from: closing ? "1" : "0", to: closing ? "0" : "1" });
        };
        check(opening, false);
        await settled(surface);
        await expect(surface).toBeVisible();
        await kind.close(page);
        if (polyfill && !kind.popover) await expect(surface).toHaveAttribute("data-closing", "");
        if (!kind.popover || !polyfill) check(await motionOf(surface), true);
        await expect(surface).toBeHidden();
        await expect(surface).not.toHaveAttribute("data-closing", "");
        if (!kind.popover) expect(await surface.evaluate((dialog) => (dialog as HTMLDialogElement).open)).toBe(false);
      });
    }
  });
}

test.describe("held closes", () => {
  test.use({ javaScriptEnabled: true });
  test("ANIM-3, MATCH-8: with the polyfill, Escape, the close button and a press outside each close the panel after its motion, and focus goes back", async ({ page }, testInfo) => {
    fixtures(testInfo.project.name);
    await page.addInitScript(() => ((window as { ufMotionPolyfill?: boolean }).ufMotionPolyfill = true));
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(PICKER_PAGE);
    const opener = page.getByRole("button", { name: "Find new location" });
    const panel = page.locator(".uf-picker-card dialog");
    for (const close of [() => page.keyboard.press("Escape"), () => panel.getByRole("button", { name: "Close" }).click(), () => page.mouse.click(1200, 450)]) {
      await opener.click();
      await settled(panel);
      await close();
      expect(await panel.evaluate((dialog) => (dialog as HTMLDialogElement).open)).toBe(true);
      await expect(panel).toBeHidden();
      await expect(opener).toBeFocused();
    }
  });

  test("ANIM-1: a reader who asks for reduced motion gets none, opening or closing", async ({ page }, testInfo) => {
    fixtures(testInfo.project.name);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(PICKER_PAGE);
    await page.getByRole("heading", { level: 1 }).getByRole("button", { name: "Choose a location" }).click();
    const sheet = page.locator("dialog.uf-picker-sheet[data-motion='seo']");
    expect(await motionOf(sheet)).toEqual([]);
    await page.keyboard.press("Escape");
    expect(await motionOf(sheet)).toEqual([]);
    await expect(sheet).toBeHidden();
  });
});
