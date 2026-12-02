import { expect, test } from "bun:test";
import config from "../cms.config";
import { pictureOf } from "../src/components/related/picture";
import { BANNER_PICTURE, CARD_PICTURE } from "../src/schema/pictures";

// THUMB-1: a card shows its page's card image, else its banner's icon (drawn whole), else its share image, else nothing.
const image = (name: string) => ({ asset: { id: name, url: `/media/${name}.png` } });

test("THUMB-1: a card's picture is the card image, then the banner's icon, then the share image", () => {
  const all = { articleCardImage: image("card"), pageBanner: { pageBannerIcon: image("icon") }, seoImage: image("share") };
  expect(pictureOf(all)).toMatchObject({ image: { id: "card" }, icon: false });
  expect(pictureOf({ ...all, articleCardImage: null })).toMatchObject({ image: { id: "icon" }, icon: true });
  expect(pictureOf({ ...all, articleCardImage: { asset: null }, pageBanner: null })).toMatchObject({ image: { id: "share" }, icon: false });
  expect(pictureOf({ pageBanner: { pageBannerIcon: { asset: "unresolved" } } })).toBeUndefined();
  expect(pictureOf({})).toBeUndefined();
});

// THUMB-2: every list that draws a page's picture asks for all of THUMB-1's stand-ins, wherever the page is read.
test("THUMB-2: every query that reads a page's card image reads its share image and banner too", () => {
  const missing: string[] = [];
  const check = (type: string, select: Record<string, unknown>, where: string) => {
    const fields = config.types.get(type)?.fields ?? {};
    if ("articleCardImage" in select) {
      const wanted = [...Object.keys(CARD_PICTURE), ...Object.keys(BANNER_PICTURE)].filter((name) => name in fields);
      for (const name of wanted) if (!(name in select)) missing.push(`${where} (${type}) has no ${name}`);
    }
    for (const [name, inner] of Object.entries(select)) {
      const field = fields[name] as { targets?: readonly string[] } | undefined;
      if (typeof inner === "object" && inner !== null && field?.targets?.length === 1) check(field.targets[0]!, inner as Record<string, unknown>, `${where}.${name}`);
    }
  };
  type Query = { targets: readonly string[]; select: object; selectByType?: Record<string, object> };
  const sites: [string, Query][] = [];
  for (const def of config.components.values()) for (const [prop, field] of Object.entries(def.props)) if ("query" in field) sites.push([`${def.name}.${prop}`, (field as { query: Query }).query]);
  for (const def of config.pages.values()) for (const [name, field] of Object.entries(def.queries ?? {})) if ("query" in field) sites.push([`${def.name}.${name}`, (field as { query: Query }).query]);
  for (const [where, query] of sites) for (const target of query.targets) check(target, { ...query.select, ...query.selectByType?.[target] } as Record<string, unknown>, where);
  expect(sites.length).toBeGreaterThan(10);
  expect(missing).toEqual([]);
});
