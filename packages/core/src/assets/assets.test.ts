import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { assetType } from "../schema/types";
import { ReferencedError } from "../server";
import { setup } from "../test/fixture";
import { UploadError, createAssetLibrary, fileStorage, sharpTransformer, type AssetLibrary, type AssetStorage, type ImageTransformer } from "./library";
import { cropRect, imageSource, parseVariant } from "./variants";

const RED = { r: 220, g: 30, b: 30 };
const GREEN = { r: 30, g: 180, b: 30 };
const BLUE = { r: 30, g: 30, b: 220 };
const YELLOW = { r: 230, g: 220, b: 30 };

/** A JPEG whose quarters are red, green (top), blue and yellow (bottom), so a crop says where it was taken from. */
async function quarters(width: number, height: number): Promise<Uint8Array> {
  const tile = (color: typeof RED) => sharp({ create: { width: width / 2, height: height / 2, channels: 3, background: color } }).png().toBuffer();
  const image = sharp({ create: { width, height, channels: 3, background: { r: 0, g: 0, b: 0 } } }).composite([
    { input: await tile(RED), left: 0, top: 0 },
    { input: await tile(GREEN), left: width / 2, top: 0 },
    { input: await tile(BLUE), left: 0, top: height / 2 },
    { input: await tile(YELLOW), left: width / 2, top: height / 2 },
  ]);
  return new Uint8Array(await image.jpeg({ quality: 95 }).toBuffer());
}

async function read(response: Response) {
  const data = new Uint8Array(await response.arrayBuffer());
  const { data: pixels, info } = await sharp(data).raw().toBuffer({ resolveWithObject: true });
  const at = (x: number, y: number) => {
    const offset = (Math.floor(y) * info.width + Math.floor(x)) * info.channels;
    return { r: pixels[offset]!, g: pixels[offset + 1]!, b: pixels[offset + 2]! };
  };
  return { width: info.width, height: info.height, format: (await sharp(data).metadata()).format, at };
}
const near = (color: { r: number; g: number; b: number }, wanted: typeof RED) => Math.abs(color.r - wanted.r) + Math.abs(color.g - wanted.g) + Math.abs(color.b - wanted.b) < 60;

let ctx: Awaited<ReturnType<typeof setup>>;
let dir: string;
let storage: AssetStorage;
let library: AssetLibrary;
let transforms = 0;
const get = (path: string) => library.serve(new Request(`http://site.test${path}`)) as Promise<Response>;

beforeAll(async () => {
  ctx = await setup();
  dir = await mkdtemp(join(tmpdir(), "cms-assets-"));
  storage = fileStorage({ dir });
  const real = sharpTransformer();
  const counting: ImageTransformer = { info: real.info, transform: (data, spec) => (transforms++, real.transform(data, spec)) };
  library = createAssetLibrary({ cms: ctx.cms, storage, transformer: counting, maxBytes: 2 * 1024 * 1024 });
});
afterAll(async () => {
  await ctx.raw.close();
  await rm(dir, { recursive: true, force: true });
});

describe("PLAT-2: the asset library", () => {
  test("an upload is stored, measured and published; what it is comes from its bytes, not its name", async () => {
    const id = await library.upload({ name: "Harbor at Dawn.PNG", data: await quarters(1200, 800) }, { folder: "Photos", alt: "The harbor" });
    const entry = await ctx.cms.get(id, "published");
    expect(entry?.data).toEqual({
      url: `/media/${id}/harbor-at-dawn.jpg`,
      mime: "image/jpeg",
      filename: "Harbor at Dawn.PNG",
      alt: "The harbor",
      width: 1200,
      height: 800,
      size: expect.any(Number),
      folder: "Photos",
      storageKey: `${id}/harbor-at-dawn.jpg`,
    });
    const served = await get(`/media/${id}/harbor-at-dawn.jpg`);
    expect(served.status).toBe(200);
    expect(served.headers.get("content-type")).toBe("image/jpeg");
    expect(served.headers.get("cache-control")).toContain("immutable");
    expect(served.headers.get("x-content-type-options")).toBe("nosniff");
    expect((await read(served)).width).toBe(1200);
  });

  test("files that aren't accepted, are empty or are too large are refused, and nothing is kept", async () => {
    const before = await ctx.cms.count("asset");
    const script = new TextEncoder().encode("<script>alert(1)</script>");
    await expect(library.upload({ name: "page.html", data: script })).rejects.toThrow(UploadError);
    // Calling it an image doesn't make it one.
    await expect(library.upload({ name: "photo.jpg", data: script })).rejects.toThrow("This file isn't a valid JPG, so it can't be uploaded.");
    await expect(library.upload({ name: "empty.png", data: new Uint8Array() })).rejects.toThrow(/empty/);
    await expect(library.upload({ name: "big.pdf", data: new Uint8Array(3 * 1024 * 1024) })).rejects.toThrow(/larger than 2 MB/);
    expect(await ctx.cms.count("asset")).toBe(before);

    const pdf = await library.upload({ name: "Menu.pdf", data: new TextEncoder().encode("%PDF-1.7 not really") });
    expect((await ctx.cms.get(pdf))?.data).toMatchObject({ mime: "application/pdf", url: `/media/${pdf}/menu.pdf` });
    // A name's accents are dropped, not turned into gaps.
    const named = await library.upload({ name: "Crème brûlée (été).pdf", data: new TextEncoder().encode("%PDF-1.7") });
    expect((await ctx.cms.get(named))?.data.url).toBe(`/media/${named}/creme-brulee-ete.pdf`);
    expect((await get(`/media/${pdf}/menu.pdf`)).headers.get("content-type")).toBe("application/pdf");
    // MEDIA-4: data files too.
    const csv = await library.upload({ name: "Rainfall.csv", data: new TextEncoder().encode("month,mm\nJan,81\n") });
    expect((await ctx.cms.get(csv))?.data).toMatchObject({ mime: "text/csv", url: `/media/${csv}/rainfall.csv` });
    expect((await get(`/media/${csv}/rainfall.csv`)).headers.get("content-type")).toBe("text/csv");
  });

  test("FILES-5: a Word document is kept as a file to save: served as an attachment, never opened as a page", async () => {
    const zip = new Uint8Array([0x50, 0x4b, 0x03, 0x04, ...new TextEncoder().encode("word/document.xml")]);
    const id = await library.upload({ name: "Data Brief.docx", data: zip });
    expect((await ctx.cms.get(id))?.data).toMatchObject({ mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", url: `/media/${id}/data-brief.docx` });
    const served = await get(`/media/${id}/data-brief.docx`);
    expect(served.headers.get("content-type")).toBe("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    expect(served.headers.get("content-disposition")).toBe("attachment");
    expect(served.headers.get("content-security-policy")).toContain("sandbox");
    expect(new Uint8Array(await served.arrayBuffer())).toEqual(zip);
    // Calling a file a Word document doesn't make it one.
    const before = await ctx.cms.count("asset");
    await expect(library.upload({ name: "letter.docx", data: new TextEncoder().encode("<html><script>alert(1)</script>") })).rejects.toThrow(/isn't a Word document/);
    // No other office kind comes with it.
    await expect(library.upload({ name: "old.doc", data: zip })).rejects.toThrow(/can't be uploaded/);
    expect(await ctx.cms.count("asset")).toBe(before);
  });

  test("an SVG is served sandboxed, so a script in it can't act as the site", async () => {
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><script>alert(1)</script><rect width="40" height="20"/></svg>');
    const id = await library.upload({ name: "mark.svg", data: svg });
    expect((await ctx.cms.get(id))?.data).toMatchObject({ mime: "image/svg+xml", width: 40, height: 20 });
    const served = await get(`/media/${id}/mark.svg`);
    expect(served.headers.get("content-security-policy")).toContain("sandbox");
    // And it has no resized copies.
    expect((await get(`/media/${id}/mark.svg?w=320`)).status).toBe(404);
  });

  test("an SVG's currentColor is drawn in the color the address gives; anything else asked a color is refused", async () => {
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="20" height="20" fill="currentColor"/><rect x="20" width="20" height="20" fill="black"/></svg>');
    const id = await library.upload({ name: "house.svg", data: svg });
    const plain = await (await get(`/media/${id}/house.svg`)).text();
    expect(plain).toContain('fill="currentColor"');
    const colored = await get(`/media/${id}/house.svg?color=b98af2`);
    expect(colored.headers.get("content-security-policy")).toContain("sandbox");
    const text = await colored.text();
    expect(text).toContain('fill="#b98af2"');
    expect(text).toContain('fill="black"');
    expect((await get(`/media/${id}/house.svg?color=red;x`)).status).toBe(400);
    const photo = await library.upload({ name: "a.jpg", data: await quarters(40, 40) });
    expect((await get(`/media/${photo}/a.jpg?color=b98af2`)).status).toBe(400);
  });

  test("descriptive fields can be changed; the file's own facts can't", async () => {
    const id = await library.upload({ name: "a.jpg", data: await quarters(400, 400) });
    await library.update(id, { alt: "Four colors", credit: "Ada", license: "CC0", folder: "Tests", focalX: 0.25, focalY: 7, url: "/elsewhere", mime: "text/html", width: 1 });
    expect((await ctx.cms.get(id, "published"))?.data).toMatchObject({ alt: "Four colors", credit: "Ada", license: "CC0", folder: "Tests", focalX: 0.25, focalY: 1, url: `/media/${id}/a.jpg`, mime: "image/jpeg", width: 400 });
    await library.update(id, { credit: "" });
    expect((await ctx.cms.get(id, "published"))?.data).not.toHaveProperty("credit");
    expect(await library.folders()).toEqual(["Photos", "Tests"]);
  });

  test("an asset in use can't be deleted; deleting one removes its file and its resized copies", async () => {
    const id = await library.upload({ name: "used.jpg", data: await quarters(800, 800) });
    const product = await ctx.cms.create("product", { name: "Pictured", image: id });
    expect((await get(`/media/${id}/used.jpg?w=320`)).status).toBe(200);
    expect((await get(`/media/${id}/used.jpg?w=320&ar=1x1`)).status).toBe(200);
    expect(await storage.list(`_v/${id}`)).toHaveLength(6);

    await expect(library.remove(id)).rejects.toThrow(ReferencedError);
    expect((await get(`/media/${id}/used.jpg`)).status).toBe(200);
    expect(await ctx.cms.whereUsed(id)).toEqual([expect.objectContaining({ id: product, path: "image" })]);

    await ctx.cms.delete(product);
    await library.remove(id);
    expect(await ctx.cms.get(id)).toBeNull();
    expect(await storage.list(id)).toEqual([]);
    expect(await storage.list(`_v/${id}`)).toEqual([]);
    expect((await get(`/media/${id}/used.jpg`)).status).toBe(404);
  });
});

describe("PLAT-3: resized copies", () => {
  let id = "";
  const url = () => `/media/${id}/quarters.jpg`;
  beforeAll(async () => {
    id = await library.upload({ name: "quarters.jpg", data: await quarters(1600, 800) });
  });

  test("a variant that isn't stored is made on first request, in the size and format asked for, and kept", async () => {
    transforms = 0;
    const first = await get(`${url()}?w=640&fm=jpeg`);
    expect(first.headers.get("content-type")).toBe("image/jpeg");
    expect(first.headers.get("cache-control")).toContain("immutable");
    expect(await read(first)).toMatchObject({ width: 640, height: 320, format: "jpeg" });
    expect(transforms).toBe(1);

    expect(await read(await get(`${url()}?w=640&fm=jpeg`))).toMatchObject({ width: 640, height: 320 });
    expect(transforms).toBe(1);
    expect(await storage.list(`_v/${id}`)).toContain(`_v/${id}/quarters.jpg/640.jpeg`);

    expect(await read(await get(`${url()}?w=320&fm=png`))).toMatchObject({ width: 320, height: 160, format: "png" });
    // Several requests for a variant that doesn't exist yet share one resize.
    transforms = 0;
    await Promise.all([1, 2, 3].map(() => get(`${url()}?w=480&fm=avif`)));
    expect(transforms).toBe(1);
  });

  test("BLOB-3: an image's sizes are stored when it is uploaded, and made again for one that lacks them", async () => {
    const sizes = (key: string) => storage.list(`_v/${key.split("/")[0]}`);
    const webp = (key: string, widths: number[]) => widths.map((width) => `_v/${key}/${width}.webp`);
    expect((await sizes(id)).filter((key) => /\/\d+\.webp$/.test(key))).toEqual(webp(`${id}/quarters.jpg`, [1024, 1280, 1600, 320, 480, 640, 768]));
    // An image whose width isn't one of them gets the next one up too, which the route answers at its own width.
    transforms = 0;
    const odd = await library.upload({ name: "odd.jpg", data: await quarters(700, 350) });
    expect(transforms).toBe(4);
    expect(await sizes(odd)).toEqual(webp(`${odd}/odd.jpg`, [320, 480, 640, 768]).sort());
    expect(await read(await get(`/media/${odd}/odd.jpg?w=768`))).toMatchObject({ width: 700 });
    expect(transforms).toBe(4);

    // One from before, without them: `cms media sizes` makes what is missing and leaves the rest.
    await storage.delete(`_v/${odd}/odd.jpg/480.webp`);
    await storage.delete(`_v/${odd}/odd.jpg/640.webp`);
    expect(await library.storeSizes({ storageKey: `${odd}/odd.jpg`, width: 700, mime: "image/jpeg" })).toEqual({ made: 2, kept: 2 });
    expect(await sizes(odd)).toHaveLength(4);
  });

  test("a crop keeps the asset's focal point in view, wherever the URL says it is", async () => {
    // A square from a 2:1 image: half of it has to go. With no focal point, the middle stays.
    const centered = await read(await get(`${url()}?w=320&ar=1x1&f=50-50`));
    expect(centered).toMatchObject({ width: 320, height: 320 });
    expect(near(centered.at(20, 20), RED)).toBe(true);
    expect(near(centered.at(300, 20), GREEN)).toBe(true);

    await library.update(id, { focalX: 0.95, focalY: 0.9 });
    const right = await read(await get(`${url()}?w=320&ar=1x1&f=95-90`));
    expect(near(right.at(20, 20), GREEN)).toBe(true);
    expect(near(right.at(20, 300), YELLOW)).toBe(true);
    // An old URL gets the crop as it is now: the focal point is read from the asset.
    const stale = await read(await get(`${url()}?w=320&ar=1x1&f=50-50`));
    expect(near(stale.at(20, 20), GREEN)).toBe(true);

    await library.update(id, { focalX: 0.05, focalY: 0.1 });
    const left = await read(await get(`${url()}?w=320&ar=1x1&f=5-10`));
    expect(near(left.at(300, 20), RED)).toBe(true);
    expect(near(left.at(300, 300), BLUE)).toBe(true);
    // A tall crop of a wide image.
    expect(await read(await get(`${url()}?w=320&ar=9x16&f=5-10`))).toMatchObject({ width: 320, height: 569 });
  });

  test("an image is never enlarged", async () => {
    const small = await library.upload({ name: "small.jpg", data: await quarters(400, 200) });
    expect(await read(await get(`/media/${small}/small.jpg?w=1024`))).toMatchObject({ width: 400, height: 200 });
  });

  test("only the listed widths, crops and formats exist, and nothing outside the storage can be reached", async () => {
    for (const query of ["w=333", "w=640&ar=7x3", "w=640&fm=bmp", "w=640.5", "w=-640", "w=", "w=99999"]) expect((await get(`${url()}?${query}`)).status).toBe(400);
    for (const path of ["/media/nope/x.jpg", "/media/nope/x.jpg?w=640", "/media/..%2F..%2Fetc%2Fpasswd", `/media/_v/${id}/quarters.jpg/640.webp`, "/media/%E0%A4%A", "/media/"]) {
      expect((await get(path)).status).toBe(404);
    }
    expect(await library.serve(new Request("http://site.test/about"))).toBeNull();
    // The URL parser resolves dot segments before the route sees them, which takes this one out of the storage's path.
    expect(await library.serve(new Request("http://site.test/media/%2e%2e/x"))).toBeNull();
    expect((await library.serve(new Request(`http://site.test${url()}`, { method: "POST" })))?.status).toBe(405);
  });

  test("the crop rectangle stays inside the image", () => {
    expect(cropRect({ width: 1600, height: 800 }, 1)).toEqual({ left: 400, top: 0, width: 800, height: 800 });
    expect(cropRect({ width: 1600, height: 800 }, 1, { x: 0, y: 0 })).toEqual({ left: 0, top: 0, width: 800, height: 800 });
    expect(cropRect({ width: 1600, height: 800 }, 1, { x: 1, y: 1 })).toEqual({ left: 800, top: 0, width: 800, height: 800 });
    expect(cropRect({ width: 800, height: 1600 }, 16 / 9, { x: 0.5, y: 0.9 })).toEqual({ left: 0, top: 1150, width: 800, height: 450 });
    expect(parseVariant(new URLSearchParams("w=640&ar=16x9"))).toEqual({ ok: true, variant: { width: 640, ratio: "16:9", format: "webp" } });
  });

  test("an image's sources list the allowed widths up to its own, with the size that reserves its space", async () => {
    const asset = (await ctx.cms.find(assetType, { where: { id }, select: { url: true, width: true, height: true, mime: true, focalX: true, focalY: true, storageKey: true } }))[0]!;
    const plain = imageSource(asset);
    // PIX-2: at its own size, a JPEG is the stored file.
    expect(plain.src).toBe(url());
    expect([...new Uint8Array(await (await get(plain.src)).arrayBuffer())]).toEqual([...(await storage.get(asset.storageKey!))!]);
    expect(plain.srcset?.split(", ").map((entry) => entry.split(" ")[1])).toEqual(["320w", "480w", "640w", "768w", "1024w", "1280w", "1600w"]);
    expect(plain).toMatchObject({ width: 1600, height: 800 });

    // A square crop of a 1600 by 800 image has 800 pixels to give: all of them, asked for at the next width up (PIX-1).
    const square = imageSource(asset, { ratio: "1:1" });
    expect(square.src).toBe(`${url()}?w=1024&ar=1x1&f=5-10&fm=webp`);
    expect(square.srcset?.split(", ").map((entry) => entry.split(" ")[1])).toEqual(["320w", "480w", "640w", "768w", "800w"]);
    expect(square).toMatchObject({ width: 800, height: 800 });
    expect(await read(await get(square.src))).toMatchObject({ width: 800, height: 800 });
    // Every URL it names is one the media route serves.
    for (const entry of square.srcset!.split(", ")) expect((await get(entry.split(" ")[0]!)).status).toBe(200);

    // An asset that is only a URL, or isn't a raster image, is used as it is.
    expect(imageSource({ url: "/demo/mug.svg", width: 120, height: 90, mime: "image/svg+xml" })).toEqual({ src: "/demo/mug.svg", width: 120, height: 90 });
    expect(imageSource({ url: "https://example.com/a.jpg", mime: "image/jpeg", width: 10, height: 10 })).toEqual({ src: "https://example.com/a.jpg", width: 10, height: 10 });
  });

  test("PIX-1: an image whose width isn't an allowed one is offered at its own width as its largest size, and comes back as it is", async () => {
    const card = await library.upload({ name: "card.jpg", data: await quarters(448, 298) });
    const asset = (await ctx.cms.find(assetType, { where: { id: card }, select: { url: true, width: true, height: true, mime: true, focalX: true, focalY: true, storageKey: true } }))[0]!;
    const source = imageSource(asset);
    // PIX-2: a JPEG's own size is its stored file, untouched; a PNG's is made, asked for at the next width up.
    expect(source.srcset).toBe(`${asset.url}?w=320&fm=webp 320w, ${asset.url} 448w`);
    expect(source).toMatchObject({ src: asset.url, width: 448, height: 298 });
    expect(await read(await get(source.src))).toMatchObject({ width: 448, height: 298 });
    const png = await library.upload({ name: "card.png", data: new Uint8Array(await (await import("sharp")).default(await quarters(448, 298)).png().toBuffer()) });
    const lossless = (await ctx.cms.find(assetType, { where: { id: png }, select: { url: true, width: true, height: true, mime: true, storageKey: true } }))[0]!;
    expect(imageSource(lossless)).toMatchObject({ src: `${lossless.url}?w=480&fm=webp`, width: 448 });
    expect(await read(await get(imageSource(lossless).src))).toMatchObject({ width: 448, height: 298 });
    // An allowed width is listed once; wider than the widest allowed, the list ends there.
    const exact = (await ctx.cms.find(assetType, { where: { id: await library.upload({ name: "exact.jpg", data: await quarters(640, 400) }) }, select: { url: true, width: true, height: true, mime: true, storageKey: true } }))[0]!;
    expect(imageSource(exact).srcset?.split(", ").map((entry) => entry.split(" ")[1])).toEqual(["320w", "480w", "640w"]);
    const wide = imageSource({ ...exact, width: 2400, height: 1500 });
    expect(wide).toMatchObject({ width: 2000, height: 1250 });
  });

  test("an image narrower than the smallest width names its own width in its srcset, and comes back at that size", async () => {
    const small = await library.upload({ name: "logo.jpg", data: await quarters(48, 48) });
    const asset = (await ctx.cms.find(assetType, { where: { id: small }, select: { url: true, width: true, height: true, mime: true, focalX: true, focalY: true, storageKey: true } }))[0]!;
    const source = imageSource(asset);
    expect(source).toMatchObject({ width: 48, height: 48 });
    expect(source.srcset).toBe(`${source.src} 48w`);
    expect(await read(await get(source.src))).toMatchObject({ width: 48, height: 48 });
  });
});
