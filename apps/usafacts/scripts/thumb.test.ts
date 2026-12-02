import { expect, test } from "bun:test";
import { pictureOf } from "../src/components/related/picture";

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
