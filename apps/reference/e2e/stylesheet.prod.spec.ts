import { expect, test } from "@cms/e2e";

const LINK = /<link rel="stylesheet" href="(\/_cms\/site\.[0-9a-f]{16}\.css)">/;

test("CSSFILE-1, CSSFILE-4: a published page, and the page for an address with none, link the site's stylesheet and hold none of it; the page's response says to preload it", async ({ request }) => {
  const page = await request.get("/journal");
  const html = await page.text();
  const href = LINK.exec(html)?.[1];
  expect(href).toBeDefined();
  expect(page.headers()["link"]).toBe(`<${href}>; rel=preload; as=style`);
  const sheet = await (await request.get(href!)).text();
  // The starter blocks' styles and the tokens are in the file, and not in the page: what is inline is the page's own blocks' rules.
  expect(sheet).toMatch(/--color-[\w-]+:/);
  const inline = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map((match) => match[1]!).join("");
  expect(inline).not.toMatch(/--color-[\w-]+:/);
  const rules = sheet.split("}").filter((rule) => rule.includes("{") && rule.length > 20).slice(0, 50);
  expect(rules.length).toBeGreaterThan(10);
  expect(rules.filter((rule) => inline.includes(rule))).toEqual([]);
  // The head links it before anything is drawn.
  expect(html.indexOf(href!)).toBeLessThan(html.indexOf("<body"));
  const missing = await request.get("/no-page-is-here");
  expect(missing.status()).toBe(404);
  expect(LINK.exec(await missing.text())?.[1]).toBe(href);
});

test("CSSFILE-2: the stylesheet is kept for good at its own name, and another name gets the current one, checked each time, never a 404", async ({ request }) => {
  const href = LINK.exec(await (await request.get("/journal")).text())![1]!;
  const current = await request.get(href);
  expect(current.status()).toBe(200);
  expect(current.headers()["content-type"]).toBe("text/css; charset=utf-8");
  expect(current.headers()["cache-control"]).toBe("public, max-age=31536000, immutable");
  const old = await request.get("/_cms/site.0123456789abcdef.css");
  expect(old.status()).toBe(200);
  expect(old.headers()["content-type"]).toBe("text/css; charset=utf-8");
  expect(old.headers()["cache-control"]).toBe("no-cache");
  expect(await old.text()).toBe(await current.text());
});
