import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

// A small, invented Builder export with the same layout and shapes as a real one, and every hard case an importer
// meets (IMP-5). Nothing here comes from any real export: the site is a made-up weather almanac.
const SPACE = "5pace000000000000000000000000000".replace(/[^0-9a-f]/g, "0");
const id = (n: number) => `f${String(n).padStart(31, "0")}`;
export const IDS = {
  topicRain: id(1),
  topicRivers: id(2),
  question: id(3),
  questionWithLegacy: id(4),
  station: id(5),
  answer: id(6),
  answerValley: id(7),
  answerValleyCopy: id(8),
  howTo: id(9),
  symbol: id(10),
  answerSlash: id(13),
  howToAtAnswer: id(14),
  howToNumbered: id(15),
  missingStation: id(99),
  missingSymbol: id(98),
};
export const asset = (assetId: string, kind: "image" | "file" = "image") => `https://cdn.builder.io/api/v1/${kind}/assets%2F${SPACE}%2F${assetId}`;
export const ASSETS = { ok: "a0000000000000000000000000000001", gone: "a0000000000000000000000000000002", failed: "a0000000000000000000000000000003", unrecorded: "a0000000000000000000000000000004", thumbnail: "a0000000000000000000000000000005", thumbnailCopy: "a0000000000000000000000000000006" };

const ref = (model: string, target: string, value?: unknown) => ({ "@type": "@builder.io/core:Reference", id: target, model, ...(value ? { value } : {}) });
let blockCounter = 0;
const element = (name: string | undefined, options: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) => ({
  "@type": "@builder.io/sdk:Element",
  "@version": 2,
  id: `builder-${(++blockCounter).toString(16).padStart(8, "0")}`,
  ...(name ? { component: { name, options } } : {}),
  ...extra,
});
const pixel = () => ({ "@type": "@builder.io/sdk:Element", id: `builder-pixel-${++blockCounter}`, tagName: "img", properties: { src: "https://cdn.builder.io/api/v1/pixel?apiKey=x", "aria-hidden": "true" } });
const page = (n: number, model: string, path: string, data: Record<string, unknown>) => ({
  id: id(n),
  name: String(data.title ?? path),
  modelId: MODEL_IDS[model],
  published: "published",
  createdDate: 1_700_000_000_000 + n,
  lastUpdated: 1_710_000_000_000 + n,
  firstPublished: 1_700_000_500_000 + n,
  query: [{ "@type": "@builder.io/core:Query", property: "urlPath", operator: "is", value: path }],
  data,
  variations: {},
});
const entry = (n: number, model: string, data: Record<string, unknown>) => ({ ...page(n, model, "", data), query: [] });

const field = (name: string, type: string, more: Record<string, unknown> = {}) => ({ "@type": "@builder.io/core:Field", name, type, ...more });
const MODEL_IDS: Record<string, string> = { topic: "m1", question: "m2", station: "m3", "answer-page": "m4", "how-to-page": "m5", symbol: "m6", "empty-model": "m7", "theme-color": "m8" };
export const models = [
  { id: "m1", name: "topic", kind: "data", fields: [field("name", "text", { required: true }), field("slug", "text"), field("icon", "PageBannerIconPicker")] },
  { id: "m2", name: "question", kind: "data", fields: [field("title", "text", { required: true }), field("defaultAnswer", "reference", { model: "" }), field("topic", "reference", { model: "" }), field("seeAlso", "json")] },
  { id: "m3", name: "station", kind: "data", fields: [field("name", "text"), field("elevation", "number", { required: true }), field("photo", "file", { allowedFileTypes: ["jpeg", "png"] }), field("directions", "longText")] },
  {
    id: "m4",
    name: "answer-page",
    kind: "page",
    fields: [field("title", "text"), field("question", "reference", { model: "" }), field("station", "reference", { model: "" }), field("seoMetadata", "model", { model: "seo" })],
  },
  // Not an identifier, as a model name and as a field name.
  { id: "m5", name: "how-to-page", kind: "page", fields: [field("title", "text"), field("20", "number", { friendlyName: "Twenty" }), field("steps", "json")] },
  { id: "m6", name: "symbol", kind: "component", fields: [field("title", "text")] },
  { id: "m7", name: "empty-model", kind: "data", fields: [field("label", "text")] },
  // The palette: each entry a ramp of colors by step, named by the entry.
  { id: "m8", name: "theme-color", kind: "data", fields: [field("100", "color"), field("500", "color")] },
];
export const registry = [
  { name: "Text", friendlyName: "Text", noWrap: true, inputs: [field("text", "richText")] },
  // TEST-5: an input with the name of the prop that keeps the options inputs don't declare.
  { name: "Spacer", inputs: [field("height", "number", { defaultValue: 16 }), field("legacy", "boolean")] },
  // OWN-3: every chart has a title, and one of three has "20".
  { name: "Chart wrapper", friendlyName: "Chart", image: "https://unpkg.com/css.gg@2.0.0/icons/svg/chart.svg", inputs: [field("title", "text", { required: true }), field("image", "file"), field("20", "number", { required: true })] },
  { name: "Callout", inputs: [field("heading", "text"), field("tone", "text", { enum: ["calm", "loud"] }), field("body", "uiBlocks")] },
  // TEST-5: the site's own Button, so Builder's stays a placeholder with its own inputs.
  { name: "Button", inputs: [field("caption", "text")] },
  // An editor plugin's picker that stores a pointer, a copy or a path where a reference belongs (MAP-7).
  { name: "Answer link", inputs: [field("answerPage", "AnswerPickerSelector")] },
  // SAFE-12: references that name no model: one points at one model, the other at two.
  { name: "Related", inputs: [field("topic", "reference", { model: "" }), field("page", "reference", { model: "" })] },
  // SAFE-12: blocks inside a list's items.
  { name: "Tabs", inputs: [field("tabs", "list", { subFields: [field("label", "text"), field("content", "uiBlocks")] })] },
  {
    name: "Station card",
    friendlyName: "Station",
    canHaveChildren: true,
    inputs: [
      field("station", "reference", { model: "m3" }),
      field("layout", "enum", { enum: [{ label: "Wide", value: "wide" }, { label: "Narrow", value: "narrow" }], defaultValue: "wide" }),
      field("caption", "text", { showIf: "(options) => options.get('layout') === 'wide'" }),
      field("note", "text", { showIf: "options => { const layout = options.get('layout'); return layout && layout.length > 3; }" }),
      // A name the renderer gives every block itself.
      field("id", "text"),
      // OWN-3: every month the one use lists is named, and one of two has its rainfall.
      field("months", "list", { subFields: [field("month", "text", { required: true }), field("mm", "number", { required: true })] }),
      // The same input twice, each with its own choices.
      field("units", "enumMultipleSelect", { enum: ["mm"], defaultValue: ["mm"], showIf: "options.get('layout') === 'wide'" }),
      field("units", "enumMultipleSelect", { enum: ["in"], showIf: "options.get('layout') === 'narrow'" }),
    ],
  },
];

// Quill HTML with paste residue, a palette color, a size class and a highlight theme.
const QUILL =
  '<p><span style="color: rgb(0, 0, 0);">Residue black,</span> <span style="color: windowtext;">windowtext,</span> ' +
  '<span style="color: rgb(77, 77, 77);">near-black,</span> <span style="color: #6d28d9;">a palette purple,</span> ' +
  '<span class="ql-size-large">large</span> and <mark data-highlight-theme="MAGENTA">a highlight</mark>.</p>';

const symbolBlocks = () => [
  element("Text", { text: "<h4>Title goes here</h4>" }, { bindings: { "component.options.text": "state.title" } }),
  element("Text", { text: "" }, { bindings: { "component.options.text": '"<h4>" + state.title + "</h4>"' } }),
  // SAFE-12: the same state bound again, in another place.
  element("Text", { text: "<p>Title again</p>" }, { bindings: { "component.options.text": "state.title" } }),
];

export const ICON = { id: "a0000000000000000000000000000005", name: "Drop", type: "image/svg+xml", url: "", svgContent: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>' };

export function entries(): Record<string, unknown[]> {
  blockCounter = 0;
  return {
    // The same picked icon on both: a copy of an asset, with its SVG, which becomes one asset.
    topic: [entry(1, "topic", { name: "Rainfall", slug: "rain", icon: ICON }), entry(2, "topic", { name: "Rivers", slug: "rivers", icon: ICON })],
    question: [
      // A cycle: the question names its default answer, which names the question.
      entry(3, "question", { title: "How much rain fell on the hill?", defaultAnswer: ref("answer-page", IDS.answer), topic: ref("topic", IDS.topicRain) }),
      // SAFE-12: a JSON field that holds a reference.
      entry(4, "question", { title: "Do rivers rise in spring?", topic: ref("topic", IDS.topicRivers), seeAlso: ref("topic", IDS.topicRain), legacyNote: "kept from an old schema" }),
    ],
    // UMODEL-5: the entry's editor thumbnail, which nothing in its content names.
    station: [{ ...entry(5, "station", { name: { "@type": "@builder.io/core:LocalizedValue", Default: "Hilltop" }, elevation: 412, photo: asset(ASSETS.ok) }), screenshot: asset(ASSETS.thumbnail) }],
    "answer-page": [
      page(6, "answer-page", "/answers/rain-on-the-hill", {
        title: "Rain on the hill",
        // A stale snapshot, with a reference nested inside it: neither is the entry's own.
        question: ref("question", IDS.question, { data: { title: "An old title", topic: ref("topic", IDS.topicRivers) } }),
        // A reference's snapshot carries the station's editor thumbnail with it (UMODEL-5).
        station: ref("station", IDS.station, { screenshot: asset(ASSETS.thumbnail) }),
        url: "/answers/rain-on-the-hill",
        blocks: [
          pixel(),
          // SAFE-12: Quill puts an image inside a paragraph.
          element("Text", { text: `<p>The gauge: <img src="${asset(ASSETS.ok)}"> on the hill.</p>` }),
          element("Text", { text: QUILL }, { responsiveStyles: { large: { marginTop: "40px", color: "rgb(20, 20, 20)" }, medium: { marginTop: "24px" }, small: { marginTop: "12px" } } }),
          element("Chart wrapper", { title: "Rain by month", image: "https://charts.example.org/rain/hill.png", 20: 3 }),
          element("Chart wrapper", { title: "Old chart", image: asset(ASSETS.ok), shareImage: asset(ASSETS.ok) }),
          element("Chart wrapper", { title: "Lost chart", image: asset(ASSETS.gone), shareImage: asset(ASSETS.gone) }),
          element("LegacyBanner", { message: "Not in the registry" }, { children: [element("Spacer", { height: 4 })] }),
          element("Symbol", { symbol: { entry: IDS.symbol, data: { title: "Hill rain" } } }),
          element(undefined, {}, { children: [element("Spacer", { height: 8 })], tagName: "section", properties: { id: "more" } }),
        ],
      }),
      page(7, "answer-page", "/answers/rain-in-the-valley", {
        title: "Rain in the valley",
        question: ref("question", IDS.question),
        station: ref("station", IDS.missingStation),
        // TEST-5: an option the component's inputs don't declare, and an empty one.
        blocks: [pixel(), element("Spacer", { height: 4, legacy: true, unit: "px", gap: null })],
      }),
      // The same path again.
      page(8, "answer-page", "/answers/rain-in-the-valley", { title: "Rain in the valley, again", blocks: [pixel(), element("Text", { text: `<p>See <img src="${asset(ASSETS.failed)}"> and <img src="${asset(ASSETS.unrecorded)}"></p>` })] }),
      // SAFE-10: the first page's path with a trailing slash, which is the same address.
      page(13, "answer-page", "/answers/rain-on-the-hill/", { title: "Rain on the hill, with a slash", blocks: [] }),
    ],
    "how-to-page": [
      page(9, "how-to-page", "/how-to/measure-rain", {
        title: "How to measure rain",
        20: 20,
        // SAFE-12: a reference inside a JSON field's items.
        steps: [{ title: "Read the gauge", see: ref("question", IDS.questionWithLegacy) }, { title: "Write it down" }],
        blocks: [
          pixel(),
          element("Callout", { heading: "You need a gauge", body: [element("Text", { text: "<p>Any straight-sided jar.</p>" })] }),
          // TEST-5: a slot's blocks as Builder sometimes keeps them, inside an object.
          element("Callout", { heading: "Or a bottle", body: { blocks: [element("Text", { text: "<p>Cut off its top.</p>" })] } }),
          element("Core:Button", { text: "Get a gauge", openLinkInNewTab: true }),
          // A symbol used with an inline copy, and one that isn't in the export.
          element("Symbol", { symbol: { entry: IDS.symbol, data: { title: "Measuring" }, content: { data: { blocks: symbolBlocks() } } } }),
          element("Symbol", { symbol: { entry: IDS.missingSymbol } }),
          element("Answer link", { answerPage: { "@type": "almanac:AnswerPointer", id: IDS.answer } }),
          element("Answer link", { answerPage: { url: "/answers/rain-in-the-valley", title: "A copy of its title" } }),
          element("Answer link", { answerPage: "/answers/rain-on-the-hill" }),
          element("Answer link", { answerPage: "/answers/nowhere" }),
          element("Answer link", { answerPage: { id: IDS.topicRain } }),
          element("Station card", { layout: "wide", months: [{ month: "Jan", mm: 31 }, { month: "Feb" }] }),
          element("Related", { topic: ref("topic", IDS.topicRain), page: ref("answer-page", IDS.answer) }),
          element("Related", { page: ref("how-to-page", IDS.howToNumbered) }),
          element("Tabs", { tabs: [{ label: "Gauges", content: [element("Text", { text: "<p>Inside a tab</p>" })] }] }),
          // HOME-2: Columns keeps each column's blocks, in a box of its own.
          element("Columns", { space: 52, stackColumnsAt: "mobile", columns: [{ width: 30, blocks: [element("Text", { text: "<p>Left column</p>" })] }, { width: 70, blocks: [element("Text", { text: "<p>Right column</p>" })] }] }),
          element("Columns", { columns: [{ blocks: [element("Text", { text: "<p>Builder's default space</p>" })] }] }),
        ],
      }),
      // SAFE-10: an answer page's path in another page model, and a page already at the suffix the valley copy would get.
      page(14, "how-to-page", "/answers/rain-on-the-hill", { title: "A how-to page at an answer page's address", blocks: [] }),
      page(15, "how-to-page", "/answers/rain-in-the-valley-2", { title: "A how-to page at a numbered address", blocks: [] }),
    ],
    symbol: [entry(10, "symbol", { title: "Section title", blocks: symbolBlocks() })],
    "empty-model": [],
    "theme-color": [
      { ...entry(11, "theme-color", { 100: "#e0f2e9", 500: "#2f855a" }), name: "Moss" },
      { ...entry(12, "theme-color", { 100: "#fdf6c3", 500: "#d4a72c" }), name: "Yellow" },
    ],
  };
}

/** What `analyze` must find in this export, exactly. */
export const EXPECTED = {
  models: 8,
  emptyModels: 1,
  entries: 15,
  pages: 7,
  layouts: 8,
  trackingPixels: 4,
  dangling: 1,
  danglingTargets: 1,
  cycles: 1,
  storedReferences: 12,
  referencesIncludingSnapshots: 13,
  localizedValues: 1,
  symbols: { entries: 1, used: 1, uses: 3, inlineCopies: 1, missing: 1 },
  unregistered: { LegacyBanner: 1 },
  assetUrls: 4,
  assetsNotInManifest: 1,
  // The hill chart, and an editor thumbnail with its copy (UMODEL-5).
  downloads: { downloaded: 3, notFound: 1, errors: 1 },
  remoteImages: 1,
  inlineColors: 4,
  // By normalized path, across page models: the valley twice, and the hill three times (a trailing slash, another model).
  duplicatePaths: { "/answers/rain-in-the-valley": 2, "/answers/rain-on-the-hill": 3 },
  undeclared: { question: { legacyNote: 1 }, "answer-page": { url: 1 } },
  undeclaredOptions: { Spacer: { unit: 1 }, "Chart wrapper": { shareImage: 2 } },
  referenceTargets: { "how-to-page.steps[].see": { question: 1 }, "how-to-page.@Related.page": { "answer-page": 1, "how-to-page": 1 }, "how-to-page.@Related.topic": { topic: 1 }, "question.defaultAnswer": { "answer-page": 1 }, "question.topic": { topic: 2 }, "question.seeAlso": { topic: 1 }, "answer-page.question": { question: 2 }, "answer-page.station": { station: 2 } },
};

/** Writes the export into a folder, laid out as Builder's archives are. With `assets`, the optional asset files too. */
export async function writeFixtureExport(dir: string, options: { assets?: string } = {}): Promise<void> {
  const content = entries();
  const put = async (path: string, data: string | Uint8Array) => {
    await mkdir(dirname(join(dir, path)), { recursive: true });
    await writeFile(join(dir, path), data);
  };
  await put("README.md", "An invented export for the importer's tests.\n");
  await put("schema/models.json", JSON.stringify(models, null, 2));
  await put("schema/components-registry.json", JSON.stringify(registry, null, 2));
  for (const [model, list] of Object.entries(content)) await put(`content/${model}.ndjson.gz`, Bun.gzipSync(new TextEncoder().encode(list.map((each) => JSON.stringify(each)).join("\n") + (list.length ? "\n" : ""))));
  const downloads = {
    [asset(ASSETS.ok)]: { url: asset(ASSETS.ok), file: `${SPACE}_${ASSETS.ok}.png`, contentType: "image/png", bytes: 68, status: 200 },
    [asset(ASSETS.gone)]: { url: asset(ASSETS.gone), file: null, contentType: null, bytes: 0, status: 404 },
    [asset(ASSETS.failed)]: { url: asset(ASSETS.failed), file: null, contentType: null, bytes: 0, status: "error" },
    // UMODEL-5: an editor thumbnail, and a file of the same bytes that no entry names.
    [asset(ASSETS.thumbnail)]: { url: asset(ASSETS.thumbnail), file: `${SPACE}_${ASSETS.thumbnail}.jpg`, contentType: "image/jpeg", bytes: 9, status: 200 },
    [asset(ASSETS.thumbnailCopy)]: { url: asset(ASSETS.thumbnailCopy), file: `${SPACE}_${ASSETS.thumbnailCopy}.jpg`, contentType: "image/jpeg", bytes: 9, status: 200 },
  };
  await put("assets/download-manifest.json", JSON.stringify(downloads, null, 2));
  await put("assets/library-assets.json", JSON.stringify({ [ASSETS.ok]: { assetId: ASSETS.ok, name: "hill-chart.png", type: "image/png", folder: "fold1", createdDate: 1_700_000_000_000, bytes: 68, width: 1, height: 1, url: asset(ASSETS.ok) } }, null, 2));
  await put("assets/library-folders.json", JSON.stringify([{ id: "fold1", name: "Charts", parentFolder: null }], null, 2));
  await put(
    "manifest.json",
    JSON.stringify({ generatedAt: "2026-01-01T00:00:00+00:00", models: models.map((model) => ({ name: model.name, id: model.id, kind: model.kind, file: `content/${model.name}.ndjson.gz`, entries: content[model.name]?.length ?? 0 })), totals: { models: models.length, entries: 12 } }, null, 2),
  );
  if (options.assets) {
    // A one-pixel PNG.
    const png = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="), (char) => char.charCodeAt(0));
    await mkdir(join(options.assets, "assets/files"), { recursive: true });
    await writeFile(join(options.assets, `assets/files/${SPACE}_${ASSETS.ok}.png`), png);
    for (const id of [ASSETS.thumbnail, ASSETS.thumbnailCopy]) await writeFile(join(options.assets, `assets/files/${SPACE}_${id}.jpg`), new TextEncoder().encode("401 page."));
    await writeFile(join(options.assets, "assets/download-manifest.json"), JSON.stringify(downloads));
  }
}

/** The same export as a zip archive, with the one top folder Builder's archives have. */
export async function zipFixtureExport(dir: string, zip: string): Promise<void> {
  const root = join(dir, "builder-export-fixture");
  await writeFixtureExport(root);
  const child = Bun.spawn(["zip", "-qr", zip, "builder-export-fixture"], { cwd: dir });
  if ((await child.exited) !== 0) throw new Error("zip failed");
}
