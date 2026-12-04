import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { iconSet, missingIconNames } from "./audits/icons";
import { iconSize, parseIcon, socialIconName } from "../src/icons/set";
import { withIconSprite } from "../src/icons/sprite";

const file = (name: string) => parseIcon(readFileSync(join(import.meta.dir, "../src/icons/svg", `${name}.svg`), "utf8"))!;

const block = (id: string, type: string, props: Record<string, unknown>) => ({ id, type, props });

test("ICON-4: the sweep lists the stored icon names the set can't draw, read as each component reads them", () => {
  const has = (name: string) => iconSet().has(name);
  const blocks = [
    block("a", "Button", { iconPosition: "Right", iconName: "download", size: "Small" }),
    block("b", "Button", { iconPosition: "Left", iconName: "kelp" }),
    block("c", "Button", { iconPosition: "None", iconName: "anchor" }),
    block("d", "IconTitle", { icon: "library", iconName: "hand-tap-64" }),
    block("e", "IconTitle", { icon: "library", iconName: "lighthouse-64" }),
    block("f", "IconTitle", { icon: "upload", iconName: "buoy" }),
    block("g", "ButtonCard", { button1: { iconPosition: "Alone", iconName: "external" }, button2: { iconPosition: "Right", iconName: "tide" } }),
  ];
  expect(missingIconNames(blocks, has)).toEqual(["kelp", "lighthouse-64", "tide"]);
});

test("ICON-1: the set holds the source's 158 files, the logo among them", () => {
  const set = iconSet();
  expect(set.size).toBe(158);
  for (const name of ["usafacts-logo", "usafacts-logo-basic", "logo-crop", "search-16", "close-16"]) expect(set.has(name)).toBe(true);
});

test("ICON-2: an icon is drawn at the width its name carries, in its file's proportions, or at the file's own size", () => {
  expect(iconSize("search-16", file("search-16"))).toEqual({ width: 16, height: 17 });
  expect(iconSize("arrow-down-22", file("arrow-down-22"))).toEqual({ width: 22, height: 22 });
  expect(iconSize("search-64", file("search-64"))).toEqual({ width: 64, height: 64 });
  expect(iconSize("letter-40", file("letter-40"))).toEqual({ width: 40, height: 27.32 });
  expect(iconSize("usafacts-logo", file("usafacts-logo"))).toEqual({ width: 66, height: 44 });
  expect(iconSize("facebook", file("facebook"))).toEqual({ width: 24, height: 24 });
});

test("ICON-2: every file of the set is read, and draws in the current color but for the logo's own black and magenta", () => {
  for (const name of iconSet()) {
    const each = file(name);
    expect(each.inner.length).toBeGreaterThan(0);
    expect(each.viewBox).toBeDefined();
  }
  expect(file("search-16").inner).toContain('fill="currentColor"');
  expect(file("usafacts-logo-basic").inner).toContain('fill="black"');
});

test("ICON-3: a social link's icon is chosen by its address", () => {
  expect(socialIconName("https://www.instagram.com/harbor")).toBe("instagram");
  expect(socialIconName("https://x.com/harbor")).toBe("twitter");
  expect(socialIconName("https://www.threads.net/@harbor")).toBe("threads");
  expect(socialIconName("https://www.youtube.com/@harbor")).toBe("youtube");
  expect(socialIconName("https://www.reddit.com/user/harbor/")).toBe("reddit");
  expect(socialIconName("https://harbor.example.org")).toBeUndefined();
  expect(socialIconName("/about")).toBeUndefined();
});

test("ICON-2: an icon drawn more than once is defined once at the top of the body, and each drawing uses it, keeping its name, class, size and color", () => {
  const arrow = (extra = "") => `<svg class="uf-icon uf-picker-go"${extra} data-icon="arrow-right-16" viewBox="-1 0 16 16" width="16" height="16" fill="none" aria-hidden="true"><path d="M1 8h12" stroke="currentColor"/></svg>`;
  const once = '<svg class="uf-icon" data-icon="search-16" viewBox="0 0 16 16" width="16" height="16"><circle cx="7" cy="7" r="5"/></svg>';
  const missing = '<svg class="uf-icon" data-icon="kelp" data-icon-missing="kelp"></svg>';
  const page = `<!DOCTYPE html><html><head></head><body class="site"><ul><li>${arrow()}</li><li>${arrow(' id="x"')}</li><li>${arrow()}</li></ul>${once}${missing}${missing}</body></html>`;
  const out = withIconSprite(page);
  const symbol = '<symbol id="uf-icon-arrow-right-16" viewBox="-1 0 16 16"><path d="M1 8h12" stroke="currentColor"/></symbol>';
  expect(out.indexOf(symbol)).toBeGreaterThan(out.indexOf('<body class="site">'));
  expect(out.indexOf(symbol)).toBeLessThan(out.indexOf("<ul>"));
  expect(out.match(/<path /g)).toHaveLength(1);
  const use = '<use href="#uf-icon-arrow-right-16" x="-1" y="0" width="16" height="16"></use>';
  // One whose box starts at 0 0 fills it.
  const square = '<svg class="uf-icon" data-icon="search-16" viewBox="0 0 16 16" width="16" height="16"><circle cx="7" cy="7" r="5"/></svg>';
  expect(withIconSprite(`<body>${square}${square}</body>`)).toContain('<svg class="uf-icon" data-icon="search-16" viewBox="0 0 16 16" width="16" height="16"><use href="#uf-icon-search-16"></use></svg>');
  expect(out).toContain(`<svg class="uf-icon uf-picker-go" data-icon="arrow-right-16" viewBox="-1 0 16 16" width="16" height="16" fill="none" aria-hidden="true">${use}</svg>`);
  expect(out).toContain(`<svg class="uf-icon uf-picker-go" id="x" data-icon="arrow-right-16" viewBox="-1 0 16 16" width="16" height="16" fill="none" aria-hidden="true">${use}</svg>`);
  expect(out.split(use)).toHaveLength(4);
  // One drawn once stays as it is, and so does a missing one.
  expect(out).toContain(once);
  expect(out.split(missing)).toHaveLength(3);
  expect(withIconSprite(`<body>${once}</body>`)).toBe(`<body>${once}</body>`);
});
