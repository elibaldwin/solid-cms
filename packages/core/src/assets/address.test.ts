import { expect, test } from "bun:test";
import { addressMedia } from "./address";
import { IMAGE_WIDTHS, imageSource } from "./variants";

const at = { base: "https://store.example/media", route: "/media", widths: IMAGE_WIDTHS };
const content = () => ({
  page: {
    hero: { url: "/media/a1/photo.jpg", storageKey: "a1/photo.jpg", mime: "image/jpeg", width: 1000, height: 500 },
    file: { url: "/media/b2/report.pdf", storageKey: "b2/report.pdf", mime: "application/pdf" },
    other: { url: "/elsewhere.png" },
  },
});

test("BLOB-2: with a public address, uploaded files link to the store, without changing what was read", () => {
  const read = content();
  const out = addressMedia(read, at);
  expect(read.page.hero.url).toBe("/media/a1/photo.jpg");
  expect(out.page.file.url).toBe("https://store.example/media/b2/report.pdf");
  expect(out.page.other).toBe(read.page.other);
  expect(addressMedia(out, at)).toEqual(out);
  expect(addressMedia(read, undefined)).toBe(read);
});

test("BLOB-3: an image's stored sizes are read from the store, and a crop or a size not stored from the server", () => {
  const hero = addressMedia(content(), at).page.hero;
  const whole = imageSource(hero);
  expect(whole.srcset).toBe(
    "https://store.example/media/_v/a1/photo.jpg/320.webp 320w, https://store.example/media/_v/a1/photo.jpg/480.webp 480w, https://store.example/media/_v/a1/photo.jpg/640.webp 640w, https://store.example/media/_v/a1/photo.jpg/768.webp 768w, https://store.example/media/a1/photo.jpg 1000w",
  );
  expect(imageSource(hero, { ratio: "1:1" }).srcset?.split(", ")[0]).toStartWith("/media/a1/photo.jpg?w=320&ar=1x1");
  expect(imageSource(hero, { format: "avif" }).srcset?.split(", ")[0]).toStartWith("/media/a1/photo.jpg?w=320&");
  // Before `cms media sizes` has stored them for every image, the server answers each size.
  const before = addressMedia(content(), { ...at, widths: [] }).page.hero;
  expect(imageSource(before).srcset?.split(", ")[0]).toStartWith("/media/a1/photo.jpg?w=320&");
});
