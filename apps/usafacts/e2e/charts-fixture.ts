// Invented content for charts and the hosts a page may ask for (CHART-2, CHART-3, QUIET-1, QUIET-2): an answer page
// with a chart that has an image, one with only its data, one whose data is on a host the server doesn't read, and an
// embed whose stored markup names a chart host, a video host and a tracker. Nothing here is from the export.
// "bun e2e/charts-fixture.ts <database url>" makes it.
import { createCms } from "@cms/core/server";
import { createPostgresDb } from "@cms/core/postgres";
import config from "../cms.config";

const [url] = process.argv.slice(2);
const db = createPostgresDb(url!, { max: 2 });
const cms = createCms({ config, db });
const id = (n: number) => `h${String(n).padStart(31, "0")}`;
const put = async (type: string, n: number, data: Record<string, unknown>) => {
  if (await cms.get(id(n))) await cms.save(id(n), data);
  else await cms.create(type, data, { id: id(n) });
  await cms.publish(id(n));
};
const rows = [
  { Month: "January", Height: "4.1" },
  { Month: "February", Height: "3.8" },
  { Month: "March", Height: "4.4" },
];
const chart = (n: string, props: Record<string, unknown>, live: Record<string, unknown>) => ({
  id: `wrap-${n}`,
  type: "Chart wrapper",
  props,
  slots: { children: [{ id: `live-${n}`, type: "FlourishLive", props: live }] },
});
await put("category", 1, { name: "Harbors", url: "/topics/harbors" });
await put("question", 2, { shortName: "Harbor tides", question: "How do the harbor's tides change?", category: id(1) });
await put("answer-page", 3, {
  title: "How do the tides change in Port Wren?",
  path: "/answers/harbor-tides/port-wren",
  question: id(2),
  category: id(1),
  blocks: [
    chart("image", { title: "Tide heights by month", image: { url: "https://cdn.usafacts.org/invented/tide-heights-{%screenshot_type%}.png" } }, { json: { template: "@flourish/line-bar-pie", version: "1", data: { data: rows } }, skeletonHeight: { mobile: "300px", tablet: "360px", desktop: "1200px" } }),
    { id: "gap-1", type: "Spacer", props: { size: "XL" } },
    chart("table", { title: "Tide data" }, { json: { template: "@flourish/line-bar-pie", version: "1", data: { data: rows } } }),
    chart("none", { title: "Harbor levels" }, { remoteJsonUrl: "https://charts.invalid/harbor-levels.json" }),
    // CHART-8: a remote chart whose data the test keeps first, so the page reads the kept copy and asks no host.
    chart("kept", { title: "Tides through the month" }, { remoteJsonUrl: "https://staticweb.usafacts.org/flourish/invented-neap-tides.json" }),
    {
      id: "embed",
      type: "RawHtml",
      props: {
        html: [
          '<iframe src="https://datawrapper.dwcdn.net/AbC12/1/" title="Rainfall at the harbor" height="400"></iframe>',
          '<iframe src="https://www.youtube.com/embed/abcdefghijk" title="A film about the harbor"></iframe>',
          '<script src="https://tracker.invalid/t.js"></script><script>window.ranStored = true</script>',
          '<img src="https://tracker.invalid/pixel.gif" alt="">',
        ].join(""),
      },
    },
  ],
});
await put("answer-page", 4, { title: "How deep is the harbor?", path: "/answers/harbor-tides/depth", question: id(2), category: id(1), blocks: [{ id: "n", type: "BigNumber", props: { value: "12", unit: "m", sentence: "deep at low tide" } }] });
// ASIDE-1: one answer page's card drawn twice, in the rail as an aside and large.
await put("answer-page", 5, { title: "When is high tide?", path: "/answers/harbor-tides/high-tide", question: id(2), category: id(1), answerCard: { title: "High tide comes twice a day.", chart: { template: "@flourish/line-bar-pie", version: "1", data: { data: rows } } } });
await put("answer-page", 6, {
  title: "Tides in cards",
  path: "/answers/harbor-tides/cards",
  question: id(2),
  category: id(1),
  blocks: [
    { id: "aside", type: "Answer Card", props: { answerPage: id(5), size: "aside" } },
    { id: "large", type: "Answer Card", props: { answerPage: id(5), size: "large" } },
  ],
});
// SLIDE-1, STATUS-1, SLIDE-3: a carousel of three charts, each framed from Flourish's public embed, and an update status on a
// page with no banner.
const framed = (n: number, flourish: string) => ({ id: `slide-${n}`, type: "Chart wrapper", props: { title: `Tides, part ${n}` }, slots: { children: [{ id: `frame-${n}`, type: "Flourish", props: { idInput: Number(flourish) } }] } });
await put("answer-page", 7, {
  title: "Tides through the year",
  path: "/answers/harbor-tides/carousel",
  question: id(2),
  category: id(1),
  blocks: [
    { id: "status", type: "DataUpdateStatus", props: { dataUpdateStatusKey: "UPDATING_WEEKLY", dateUpdated: "2026-03-02T12:00:00Z" } },
    { id: "slides", type: "DotCarousel", props: {}, slots: { children: [framed(1, "1111111"), framed(2, "2222222"), framed(3, "3333333")] } },
    // SLIDE-3: a chart with a description, which its dialog shows again under its title.
    { ...framed(4, "4444444"), props: { title: "Tides, described", chartText: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "The tide rises twice a day." }] }] } } },
  ],
});
// DESC-1: each wrapper with a description of an empty paragraph, of a paragraph of spaces, and of text.
const descriptions: Record<string, unknown> = {
  empty: { type: "doc", content: [{ type: "paragraph" }] },
  spaces: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "   " }] }] },
  real: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "The tide rises twice a day." }] }] },
};
await put("answer-page", 8, {
  title: "Tides, described or not",
  path: "/answers/harbor-tides/described",
  question: id(2),
  category: id(1),
  blocks: [
    // TYPED-1: a wrapper with downloads of its own, its chart not a Flourish one.
    { id: "cw-downloads", type: "Chart wrapper", props: { title: "Chart, downloads", image: { url: "https://cdn.usafacts.org/invented/tide-downloads.png" } } },
    ...Object.entries(descriptions).flatMap(([name, chartText]) => [
    { id: `cw-${name}`, type: "Chart wrapper", props: { title: `Chart, ${name}`, chartText, chartExplanationTriggerText: `How do the tides turn, ${name}?` }, slots: { children: [{ id: `cw-frame-${name}`, type: "Flourish", props: { idInput: 4444444 } }] } },
    { id: `icw-${name}`, type: "InteractiveChartWrapper", props: { title: `Interactive, ${name}`, flourishIds: [{ id: "4444444" }], chartText } },
    ]),
  ],
});
await db.close();
