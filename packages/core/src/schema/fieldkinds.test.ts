import { afterAll, beforeAll, expect, test } from "bun:test";
import { presentValue } from "../content/present";
import { comp, setup } from "../test/fixture";
import { defineConfig } from "../config/define";
import { page } from "./config";
import { f } from "./fields";
import { validateEntry } from "../content/validate";
import { type } from "./types";

const card = type("card", { title: f.text(), picture: f.image(), accent: f.color("palette"), kinds: f.multiSelect(["chart", "photo", "map"]), data: f.file({ accept: "text/csv" }) });
const config = defineConfig({ types: [card], tokens: { palette: { blue: { $value: "#2563eb" } }, text: { lg: { $value: "1.25rem" } } } });
const strict = defineConfig({ types: [card], remoteHosts: ["charts.example.org", "*.cdn.example.net"] });
const check = (data: Record<string, unknown>) => validateEntry(config, "card", { title: "T", ...data }).map((issue) => `${issue.path}: ${issue.message}`);

test("MEDIA-1: an image is a library asset or a web address, never both, and reaches a component in one shape", () => {
  expect(check({ picture: { url: "https://example.org/a.png", width: 10, height: 5, alt: "A" } })).toEqual([]);
  expect(check({ picture: { asset: "asset-1", url: "https://example.org/a.png" } })).toEqual(["picture: is both a library image and an address: choose one"]);
  expect(check({ picture: { url: "javascript:alert(1)" } })).toEqual(["picture.url: must be a web address (http or https)"]);
  const field = card.fields.picture;
  expect(presentValue(field, { url: "https://example.org/a.png", width: 10, height: 5, alt: "A" })).toEqual({ url: "https://example.org/a.png", remote: true, alt: "A", width: 10, height: 5 });
  // A library asset, once resolved, with this place's alt text over the asset's own.
  expect(presentValue(field, { asset: { id: "asset-1", url: "/media/a.jpg", alt: "Own", width: 100, height: 50 }, alt: "Here" })).toEqual({ id: "asset-1", url: "/media/a.jpg", alt: "Here", width: 100, height: 50 });
  expect(presentValue(field, {})).toBeUndefined();
});

test("MEDIA-1: an image or a color inside an object or a list reaches a component in the same shape as one on its own", () => {
  const banner = f.object({ icon: f.image(), tint: f.color("palette"), name: f.text() });
  expect(presentValue(banner, { icon: { asset: { id: "a", url: "/media/a.svg" } }, tint: { token: "palette.blue" }, name: "Globe" })).toEqual({ icon: { id: "a", url: "/media/a.svg" }, tint: "var(--palette-blue)", name: "Globe" });
  expect(presentValue(f.array(f.image()), [{ url: "https://example.org/a.png" }])).toEqual([{ url: "https://example.org/a.png", remote: true }]);
});

test("FIELD-1: a color is a token of its group or a valid CSS color, and a component gets a custom property or the color", () => {
  expect(check({ accent: { token: "palette.blue" } })).toEqual([]);
  expect(check({ accent: { raw: "#205060" } })).toEqual([]);
  expect(check({ accent: { token: "text.lg" } })).toEqual(["accent: must be a palette token"]);
  expect(check({ accent: { raw: "red;}body{color:blue" } })).toEqual(["accent: must be a token or a CSS color"]);
  expect(presentValue(card.fields.accent, { token: "palette.blue" })).toBe("var(--palette-blue)");
  expect(presentValue(card.fields.accent, { raw: "#205060" })).toBe("#205060");
});

test("FIELD-3: a multi-select holds several of its choices, each once", () => {
  expect(check({ kinds: ["chart", "map"] })).toEqual([]);
  expect(check({ kinds: ["chart", "video"] })).toEqual(["kinds: holds an option that isn't allowed"]);
  expect(check({ kinds: ["map", "map"] })).toEqual(["kinds: holds an option twice"]);
  expect(check({ kinds: "chart" })).toEqual(["kinds: must be a list of options"]);
});

test("MEDIA-3: with a list of hosts, an image by address is refused from any other, with a plain reason", () => {
  const strictCheck = (url: string) => validateEntry(strict, "card", { title: "T", picture: { url } }).map((issue) => `${issue.path}: ${issue.message}`);
  expect(strictCheck("https://charts.example.org/a.png")).toEqual([]);
  expect(strictCheck("https://img.cdn.example.net/a.png")).toEqual([]);
  expect(strictCheck("https://elsewhere.example.com/a.png")).toEqual(["picture.url: is on elsewhere.example.com, which this site doesn't take images from"]);
  // Without a list, any host will do.
  expect(check({ picture: { url: "https://elsewhere.example.com/a.png" } })).toEqual([]);
});

test("MEDIA-4: a file is a library asset or an address, and a component gets its address and name either way", () => {
  expect(check({ data: { url: "https://example.org/data/rain%20fall.csv" } })).toEqual([]);
  expect(check({ data: { asset: "asset-2", url: "https://example.org/a.csv" } })).toEqual(["data: is both a library file and an address: choose one"]);
  expect(validateEntry(strict, "card", { title: "T", data: { url: "https://elsewhere.example.com/a.csv" } }).map((issue) => issue.message)).toEqual(["is on elsewhere.example.com, which this site doesn't take files from"]);
  expect(presentValue(card.fields.data, { url: "https://example.org/data/rain%20fall.csv" })).toEqual({ url: "https://example.org/data/rain%20fall.csv", remote: true, filename: "rain fall.csv" });
  const asset = { id: "asset-2", url: "/media/asset-2/rain.csv", mime: "text/csv", filename: "rain.csv" };
  expect(presentValue(card.fields.data, { asset })).toEqual(asset);
});

// FIELD-2: names that aren't JavaScript identifiers are taken as they are, as keys, columns and component names.
const odd = page("explanser-page", { route: "/explainers/*path", fields: { title: f.text(), 20: f.number({ label: "Twenty" }), "Chart wrapper title": f.text() }, allow: [comp("Chart wrapper", { "show-legend": f.boolean() })] });
const oddConfig = defineConfig({ pages: [odd], components: [comp("Chart wrapper", { "show-legend": f.boolean() })] });
let ctx: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  ctx = await setup(oddConfig);
});
afterAll(() => ctx.raw.close());

test("FIELD-2: a type, field and component named with dashes, spaces or digits are stored, found and read back", async () => {
  const id = await ctx.cms.create("explanser-page", {
    title: "Odd names",
    path: "/explainers/odd",
    20: 20,
    "Chart wrapper title": "Rain",
    blocks: [{ id: "c1", type: "Chart wrapper", props: { "show-legend": true } }],
  });
  await ctx.cms.publish(id);
  expect(await ctx.cms.find("explanser-page", { where: { 20: 20 }, select: { 20: true, "Chart wrapper title": true } })).toMatchObject([{ 20: 20, "Chart wrapper title": "Rain" }]);
  const page = await ctx.cms.fetchPage("/explainers/odd");
  expect(page.page?.fields).toMatchObject({ 20: 20, "Chart wrapper title": "Rain" });
  expect(page.page?.blocks[0]).toMatchObject({ type: "Chart wrapper", props: { "show-legend": true } });
});
