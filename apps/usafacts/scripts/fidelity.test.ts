import { chromium, type Browser } from "@playwright/test";
import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { collect, type CollectOptions } from "./fidelity/collect";
import { measureInteractions } from "./fidelity/interact";
import { listControls, measureStates, type OpenedState } from "./fidelity/opened";
import { record, replayContext, walk } from "./fidelity/record";
import { readSideways } from "./fidelity/sideways";
import { rowScores } from "./fidelity/report";
import { alignByPlace, emptyTally, percent, RULES, sameChanges, scorePage } from "./fidelity/score";

// The fidelity tool, checked against itself on invented pages (FID-8), and its recordings against a stand-in site
// (FID-13).

const HERE: CollectOptions = { idAttribute: "data-fid-id", nameAttribute: "data-fid-c", partAttribute: "data-fid-part", partSelectors: {}, ignore: "" };
const LIVE: CollectOptions = { idAttribute: "builder-id", nameAttribute: null, partAttribute: null, partSelectors: { header: "body > header" }, ignore: "" };
const types = new Map([
  ["builder-a1", "Callout"],
  ["builder-b2", "Card"],
]);

/** An invented page in either site's markup; `plant` changes one thing in it. */
const page = (side: "live" | "here", plant: { size?: string; color?: string; nudge?: string; ground?: string; under?: string } = {}) => {
  const block = (id: string, name: string) => (side === "live" ? `builder-id="${id}"` : `data-fid-id="${id}" data-fid-c="${name}"`);
  return `<!doctype html><html><head><style>
    body { margin: 0; font: 400 16px/24px sans-serif; color: rgb(84, 85, 91); }
    header, section { padding: 16px 40px; }
    .card { background: #f7f7f3; border-radius: 8px; padding: 12px; }
    h2 { font: 500 24px/32px sans-serif; margin: 0; }
  </style></head><body>
    <header ${side === "here" ? 'data-fid-part="header"' : ""}><a href="/">Home</a> <a href="/about">About</a></header>
    <section ${block("builder-a1", "Callout")}>
      <h2>A callout</h2>
      <p style="font-size: ${plant.size ?? "16px"}">Its body text, in the body size.</p>
    </section>
    <section ${block("builder-b2", "Card")}>
      <div class="card"${plant.ground ? ` style="background: ${plant.ground}"` : ""}>
        <h2 style="color: ${plant.color ?? "rgb(34, 34, 34)"}; margin-bottom: ${plant.under ?? "0px"}">A card</h2>
        <p style="position: relative; left: ${plant.nudge ?? "0px"}">The card's line.</p>
        <img alt="" width="40" height="40" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40'/%3E">
      </div>
    </section>
  </body></html>`;
};

let browser: Browser;
beforeAll(async () => {
  browser = await chromium.launch({ headless: true });
});
afterAll(async () => {
  await browser?.close();
});

const collected = async (html: string, options: CollectOptions) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  try {
    const tab = await context.newPage();
    await tab.setContent(html);
    return await tab.evaluate(collect, options);
  } finally {
    await context.close();
  }
};

test("FID-8: a page measured against itself scores 100 on every score, with nothing to report", async () => {
  const here = await collected(page("here"), HERE);
  const score = scorePage(here, here, types);
  expect(score.mismatches).toEqual([]);
  expect(score.inner ?? []).toEqual([]);
  expect(Object.keys(score.components).sort()).toEqual(["Callout", "Card", "shell:header"]);
  for (const tally of Object.values(score.components)) {
    expect([percent(tally.type), percent(tally.color), percent(tally.layout), percent(tally.presence)]).toEqual([100, 100, 100, 100]);
    expect(tally.extra).toBe(0);
  }
});

test("FID-3 and FID-8: blocks pair by id across the two sites' markup, and one wrong size, one wrong color and one moved element are reported, and nothing else", async () => {
  const live = await collected(page("live"), LIVE);
  expect(scorePage(live, await collected(page("here"), HERE), types).mismatches).toEqual([]);
  const here = await collected(page("here", { size: "14px", color: "rgb(0, 0, 0)", nudge: "30px" }), HERE);
  const score = scorePage(live, here, types);
  expect(score.mismatches.map(({ component, kind, live, here }) => ({ component, kind, live, here }))).toEqual([
    { component: "Callout", kind: "size", live: "16px", here: "14px" },
    { component: "Card", kind: "color", live: "rgb(34, 34, 34)", here: "rgb(0, 0, 0)" },
    { component: "Card", kind: "across", live: "52px", here: "82px" },
  ]);
  expect(percent(score.components.Callout!.type)).toBe(50);
  expect(percent(score.components.Card!.presence)).toBe(100);
});

test("FID-3: a block inside a fragment pairs with the live block of its own id", async () => {
  const card = (attributes: string) => `<!doctype html><html><body><section ${attributes} style="padding: 20px"><p style="font: 16px/24px sans-serif">The card's line.</p><img alt="" width="40" height="40" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40'/%3E"></section></body></html>`;
  const live = await collected(card('builder-id="builder-c3"'), LIVE);
  const here = await collected(card('data-fid-id="builder-f9__builder-c3" data-fid-c="Card"'), HERE);
  const score = scorePage(live, here, new Map([["builder-c3", "Card"]]));
  expect(score.components["Card"]!.presence).toEqual([2, 2]);
  expect(score.components["Card"]!.instances).toBe(1);
  expect(score.mismatches).toEqual([]);
});

test("FID-3: a fragment placed several times pairs each place with the live block of its id in page order", async () => {
  const cards = (attributes: (index: number) => string) => `<!doctype html><html><body>${[0, 1, 2].map((index) => `<section ${attributes(index)} style="padding: 20px"><p style="font: 16px/24px sans-serif">Card ${index}.</p></section>`).join("")}</body></html>`;
  const live = await collected(cards(() => 'builder-id="builder-c3"'), LIVE);
  const here = await collected(cards((index) => `data-fid-id="builder-use${index}__builder-c3" data-fid-c="Card"`), HERE);
  const score = scorePage(live, here, new Map([["builder-c3", "Card"]]));
  expect(score.components["Card"]!.presence).toEqual([3, 3]);
  expect(score.components["Card"]!.instances).toBe(3);
  expect(score.mismatches).toEqual([]);
});

test("FID-3: a list chosen by decision counts a row it pairs elsewhere on the page once, found and of, so presence stays within 100", async () => {
  const rows = (order: string[], attribute: string) => `<!doctype html><html><body><section ${attribute}>${order.map((title) => `<p style="font: 16px/24px sans-serif">${title}</p>`).join("")}</section></body></html>`;
  const live = await collected(rows(["Tides turn", "Storm surges", "Sand bars"], "data-list"), { ...LIVE, partSelectors: { listing: "[data-list]" } });
  const here = await collected(rows(["Sand bars", "Tides turn", "Storm surges"], 'data-fid-part="listing"'), HERE);
  const listing = scorePage(live, here, new Map(), RULES).components["shell:listing"]!;
  expect(listing.presence).toEqual([3, 3]);
});

test("FID-3: a card that draws the mark where live draws its image is missing that image, in a list chosen by decision too", async () => {
  const rows = (cards: string[], attribute: string) => `<!doctype html><html><body><section ${attribute}>${cards.map((card) => `<p style="font: 16px/24px sans-serif">${card === "mark" ? '<span class="mark" style="display: inline-block; width: 40px; height: 40px">USAFacts</span>' : '<img style="width: 40px; height: 40px" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">'} A page</p>`).join("")}</section></body></html>`;
  const live = await collected(rows(["image", "image", "image"], "data-list"), { ...LIVE, partSelectors: { listing: "[data-list]" } });
  const here = await collected(rows(["image", "mark", "mark"], 'data-fid-part="listing"'), { ...HERE, ignore: ".mark", standIns: ".mark" });
  const score = scorePage(live, here, new Map(), RULES);
  // Three titles paired, one image paired, two drawn as the mark: 4 of 6.
  expect(score.components["shell:listing"]!.presence).toEqual([4, 6]);
  expect(score.components["shell:listing"]!.extra).toBe(0);
  expect(score.mismatches).toContainEqual(expect.objectContaining({ component: "shell:listing", kind: "missing", live: "2 images" }));
});

test("FID-11: a related card for a page live doesn't list draws the mark, and live's picture there is kept apart; a card both list still misses its picture", async () => {
  const rows = (cards: [string, "image" | "mark"][], attribute: string) => `<!doctype html><html><body><section ${attribute}>${cards.map(([title, kind]) => `<p style="font: 16px/24px sans-serif">${kind === "mark" ? '<span class="mark" style="display: inline-block; width: 40px; height: 40px">USAFacts</span>' : '<img style="width: 40px; height: 40px" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">'} ${title}</p>`).join("")}</section></body></html>`;
  const live = await collected(rows([["Tides turn", "image"], ["Storm surges", "image"], ["Sand bars", "image"]], "data-list"), { ...LIVE, items: "p", partSelectors: { listing: "[data-list]" } });
  const other = await collected(rows([["Tides turn", "image"], ["Harbor lights", "mark"], ["Gull Bay", "mark"]], 'data-fid-part="listing"'), { ...HERE, items: "p", ignore: ".mark", standIns: ".mark" });
  const chosen = scorePage(live, other, new Map(), RULES).components["shell:listing"]!;
  expect(chosen.presence).toEqual([2, 4]);
  expect(chosen.keptPresence).toBe(2);
  const same = await collected(rows([["Tides turn", "image"], ["Storm surges", "mark"], ["Sand bars", "mark"]], 'data-fid-part="listing"'), { ...HERE, items: "p", ignore: ".mark", standIns: ".mark" });
  expect(scorePage(live, same, new Map(), RULES).components["shell:listing"]!.keptPresence).toBeUndefined();
});

test("MATCH-9: a page wider than the screen says by how much and names the outermost element past the edge; one that scrolls inside its own box doesn't count", async () => {
  const at390 = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    const row = (style: string) => `<!doctype html><html><body style="margin: 0"><main style="display: flex"><fieldset class="pills" style="display: flex; margin: 0; padding: 0; border: 0; ${style}"><span style="flex: none; width: 600px">pills</span></fieldset></main></body></html>`;
    await at390.setContent(row("overflow-x: auto"));
    expect(await at390.evaluate(readSideways)).toEqual({ over: 210, culprit: "fieldset.pills, 0 to 600" });
    await at390.setContent(row("overflow-x: auto; min-inline-size: 0"));
    expect(await at390.evaluate(readSideways)).toEqual({ over: 0, culprit: null });
  } finally {
    await at390.close();
  }
});

test("MATCH-9: a drawing that shows past its part's box where live's is cut at it is listed, by how far", async () => {
  const banner = (attribute: string, clip: boolean) => `<!doctype html><html><body style="margin: 0"><section ${attribute} style="position: relative; height: 162px; ${clip ? "overflow: hidden;" : ""}"><svg style="position: absolute; top: 0; left: 0; width: 100%; height: 188px"><rect width="10" height="10" /></svg><h1 style="position: relative; margin: 0; font: 32px/40px sans-serif">A title</h1></section><p>Below</p></body></html>`;
  const live = await collected(banner("data-banner", true), { ...LIVE, partSelectors: { banner: "[data-banner]" } });
  const spilling = scorePage(live, await collected(banner('data-fid-part="banner"', false), HERE), types);
  expect(spilling.spills).toEqual([{ component: "shell:banner", kind: "svg", by: 26 }]);
  expect(scorePage(live, await collected(banner('data-fid-part="banner"', true), HERE), types).spills).toBeUndefined();
});

test("SEARCH-5: lists that differ by decision pair their first items by place, and the runs inside an item by order", () => {
  const run = (text: string, item?: number) => ({ text, item }) as Parameters<typeof alignByPlace>[0][number];
  const live = [run("Search results"), run("Unemployment in the US", 0), run("Updates monthly", 0), run("The Fed", 1), run("Oct 28", 1), run("Third", 2)];
  const here = [run("Search results"), run("Unemployment in Missouri", 7), run("A storm diary", 9), run("Mar 2", 9), run("Third here", 12)];
  // The headings pair by text; item 0 with 7 (one run each pairs), 1 with 9, and only the first two items are asked for.
  expect(alignByPlace(live, here, 2)).toEqual([[0, 0], [1, 1], [3, 2], [4, 3]]);
});

test("FID-3: a block that names an inner box is measured by it, as the live block that carries its attributes there", async () => {
  const band = (outer: string, inner: string) => `<!doctype html><html><body style="margin: 0"><section ${outer} style="background: #fff; padding: 0 80px"><div ${inner}><p style="font: 16px/24px sans-serif">A row of videos.</p></div></section></body></html>`;
  const live = await collected(band("", 'builder-id="builder-v1"'), LIVE);
  const here = await collected(band('data-fid-id="builder-v1" data-fid-c="Series"', "data-fid-box"), HERE);
  expect(here.blocks[0]!.box).toEqual(live.blocks[0]!.box);
  expect(here.blocks[0]!.ground.bg).toBe(live.blocks[0]!.ground.bg);
  const score = scorePage(live, here, new Map([["builder-v1", "Series"]]));
  expect(score.mismatches).toEqual([]);
});

test("FID-11: a difference the owner's decision keeps is counted apart, only where it names, and the standard is judged without it", async () => {
  const text = (rich: string, plain: string) => `<p style="font: 16px/24px sans-serif; color: ${rich}">Stored rich text, in the retired grey.</p><p style="font: 16px/24px sans-serif; color: ${plain}">Plain text in the same grey.</p>`;
  const live = await collected(`<!doctype html><html><body><section builder-id="builder-r1">${text("rgb(84, 85, 91)", "rgb(84, 85, 91)")}</section></body></html>`, LIVE);
  const here = await collected(
    `<!doctype html><html><body><section data-fid-id="builder-r1" data-fid-c="Text"><div class="cms-rich-text"><p style="font: 16px/24px sans-serif; color: rgb(78, 78, 78)">Stored rich text, in the retired grey.</p></div><p style="font: 16px/24px sans-serif; color: rgb(78, 78, 78)">Plain text in the same grey.</p></section></body></html>`,
    HERE,
  );
  const score = scorePage(live, here, new Map([["builder-r1", "Text"]]));
  expect(score.mismatches.map(({ kind, text, kept }) => ({ kind, text: text?.slice(0, 11), kept }))).toEqual([
    { kind: "color", text: "Stored rich", kept: "OWN-4's retired grey" },
    { kind: "color", text: "Plain text ", kept: undefined },
  ]);
  const row = rowScores(new Map([[1280, score.components["Text"]!]]));
  // The block's ground counts three items of color too: 3 of 5 with the kept run, 4 of 5 without it.
  expect(row.widths[1280]!.color).toBe(60);
  expect(row.widths[1280]!.colorWithout).toBe(80);
  expect(row.meets[1280]).toBe(false);
});

test("FID-11 and LOAD-5: Datawrapper's skeleton where live's frame is empty, and a held chart's box where live's frame drew, are kept, on Datawrapper's ground only", async () => {
  const held: CollectOptions = { ...HERE, heldCharts: '.uf-chart-box:not([data-state="drawn"])' };
  const charts = (side: "live" | "here") => {
    const box = (id: string, name: string) =>
      side === "live"
        ? `<section builder-id="${id}" style="height: 400px"><iframe title="Chart" style="border: 0; width: 600px; height: 400px"></iframe></section>`
        : `<section data-fid-id="${id}" data-fid-c="${name}" class="uf-chart-box" data-state="loading" style="height: 400px; background: rgb(247, 247, 243); border-radius: 12px"></section>`;
    return `<!doctype html><html><body style="margin: 0">${box("builder-d1", "Datawrapper")}${box("builder-c1", "Chart")}</body></html>`;
  };
  const live = await collected(charts("live"), LIVE);
  const here = await collected(charts("here"), held);
  expect(here.images.map((image) => image.kind)).toEqual(["held", "held"]);
  const score = scorePage(live, here, new Map([["builder-d1", "Datawrapper"], ["builder-c1", "Chart"]]));
  expect(score.mismatches.map(({ component, kind, kept }) => ({ component, kind, kept }))).toEqual([
    { component: "Datawrapper", kind: "background", kept: "LOAD-5's Datawrapper skeleton" },
    { component: "Datawrapper", kind: "radius", kept: "LOAD-5's Datawrapper skeleton" },
    { component: "Datawrapper", kind: "missing", kept: "LOAD-5's held chart" },
    { component: "Chart", kind: "background", kept: undefined },
    { component: "Chart", kind: "radius", kept: undefined },
    { component: "Chart", kind: "missing", kept: "LOAD-5's held chart" },
  ]);
  expect(score.components["Datawrapper"]!.extra).toBe(0);
  const datawrapper = rowScores(new Map([[1280, score.components["Datawrapper"]!]])).widths[1280]!;
  expect([datawrapper.color, datawrapper.colorWithout, datawrapper.presence, datawrapper.presenceWithout]).toEqual([33.3, 100, 0, 100]);
  const chart = rowScores(new Map([[1280, score.components["Chart"]!]])).widths[1280]!;
  expect([chart.color, chart.colorWithout, chart.presenceWithout]).toEqual([33.3, undefined, 100]);
});

test("FID-2: a link's underline counts for the text drawn inside it, whatever element holds the text", async () => {
  const para = (inner: string) => `<!doctype html><html><body><section builder-id="builder-l1" data-fid-id="builder-l1" data-fid-c="Text"><p style="font: 16px/24px sans-serif">Requests, which the ${inner} reviews.</p></section></body></html>`;
  const live = await collected(para('<a href="/omb" style="color: rgb(84, 85, 91)">Office of Management and Budget</a>'), LIVE);
  const here = await collected(para('<a href="/omb"><span style="color: rgb(84, 85, 91)">Office of Management and Budget</span></a>'), HERE);
  for (const side of [live, here]) expect(side.runs.find((run) => run.text === "Office of Management and Budget")?.deco).toBe("underline");
});

test("FID-4: one color written two ways is one color, what only one side has is counted, and text hidden for the eye isn't measured", async () => {
  const live = await collected(page("live"), LIVE);
  const hidden = '<span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)">Only for a screen reader</span>';
  const here = await collected(page("here", { color: "#222222" }).replace("<p style=\"position", "<p hidden style=\"position").replace("<h2 style", `${hidden}<h2 style`), HERE);
  expect(here.runs.map((run) => run.text)).not.toContain("Only for a screen reader");
  const score = scorePage(live, here, types);
  expect(score.mismatches.filter((each) => each.kind === "color")).toEqual([]);
  expect(score.components.Card!.presence).toEqual([2, 3]);
});

test("FID-3: an image only one side draws doesn't shift the pairing of the images after it", async () => {
  const icons = (extra: boolean) => page("live").replace("<img alt", `${extra ? '<svg style="position:absolute" width="16" height="16"></svg>' : ""}<svg width="24" height="24"></svg><svg width="24" height="24"></svg><img alt`);
  const live = await collected(icons(true), LIVE);
  const here = await collected(icons(false).replace(/builder-id="([^"]+)"/g, (_, id: string) => `data-fid-id="${id}" data-fid-c="${types.get(id)}"`).replace("<header", '<header data-fid-part="header"'), HERE);
  const score = scorePage(live, here, types);
  expect(score.mismatches).toEqual([]);
  expect(score.components.Card!.presence).toEqual([5, 6]);
});

test("FID-2: a run's font smoothing counts with its type, and a form field is collected with its ground and placeholder, and missing when only one side draws it", async () => {
  const withField = (html: string) => html.replace("<img alt", '<input type="email" placeholder="Email" style="border:0;border-radius:24px;background:#fff"><img alt');
  const live = await collected(withField(page("live")).replace("body { margin: 0;", "body { -webkit-font-smoothing: antialiased; margin: 0;"), LIVE);
  expect(live.images.filter((image) => image.kind === "field")).toHaveLength(1);
  expect(live.runs.map((run) => run.text)).toContain("Email");
  const here = await collected(page("here"), HERE);
  const score = scorePage(live, here, types);
  expect(new Set(score.mismatches.filter((each) => each.kind === "smoothing").map((each) => `${each.live} → ${each.here}`))).toEqual(new Set(["antialiased → auto"]));
  expect(score.mismatches).toContainEqual(expect.objectContaining({ component: "Card", kind: "missing", live: "Email" }));
  expect(score.components.Card!.presence).toEqual([3, 5]);
});

test("FID-13: a recorded page replays with nothing asked of the site, and what isn't in the recording is refused", async () => {
  const asked: string[] = [];
  const server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      asked.push(url.pathname);
      if (url.pathname === "/style.css") return new Response("p { color: rgb(1, 2, 3); }", { headers: { "content-type": "text/css" } });
      if (url.pathname === "/dot.svg") return new Response("<svg xmlns='http://www.w3.org/2000/svg' width='20' height='20'><rect width='20' height='20'/></svg>", { headers: { "content-type": "image/svg+xml" } });
      if (url.pathname === "/fresh") return new Response("fresh");
      return new Response(`<!doctype html><link rel="stylesheet" href="/style.css"><p>Recorded text</p><img src="/dot.svg"><script>fetch("/fresh?at=" + Date.now() + Math.random()).then((r) => r.text()).then((t) => document.body.dataset.fresh = t, () => document.body.dataset.fresh = "refused")</script>`, { headers: { "content-type": "text/html" } });
    },
  });
  const dir = await mkdtemp(join(tmpdir(), "fidelity-record-"));
  try {
    const base = `http://localhost:${server.port}`;
    const meta = await record(browser, base, "/", dir);
    expect(meta.status).toBe(200);
    expect(asked).toContain("/style.css");
    const before = asked.length;
    const context = await replayContext(browser, dir);
    try {
      const tab = await context.newPage();
      const drawn: { color: string; image: number; fresh?: string }[] = [];
      await walk(tab, base + "/", async () => {
        await tab.waitForFunction(() => document.body.dataset.fresh);
        drawn.push(await tab.evaluate(() => ({ color: getComputedStyle(document.querySelector("p")!).color, image: document.images[0]!.naturalWidth, fresh: document.body.dataset.fresh })));
      }, { limitMs: 10_000 });
      expect(drawn[0]).toEqual({ color: "rgb(1, 2, 3)", image: 20, fresh: "refused" });
    } finally {
      await context.close();
    }
    expect(asked.length).toBe(before);
  } finally {
    await server.stop(true);
    await rm(dir, { recursive: true, force: true });
  }
}, 60_000);

test("FID-10: a score with nothing compared is no pass, and a row is ticked only on the scores it has", () => {
  const nothing = rowScores(new Map([[1280, emptyTally()], [390, emptyTally()]]));
  expect(nothing.widths[1280]!.type).toBeNull();
  expect(nothing.meets[1280]).toBe(false);
  expect(nothing.measured).toBe(0);
  const textOnly = { ...emptyTally(), type: [10, 10] as [number, number], color: [10, 10] as [number, number], layout: [10, 10] as [number, number], presence: [10, 10] as [number, number] };
  const partial = rowScores(new Map([[1280, textOnly], [390, { ...textOnly, presence: [5, 10] as [number, number] }]]));
  expect(partial.meets[1280]).toBe(true);
  expect(partial.meets[390]).toBe(false);
  expect(partial.measured).toBe(8);
});

test("FID-9 and FID-8: a difference planted inside an opened state is reported, and a state that doesn't open here scores nothing present", async () => {
  const sheet = (side: "live" | "here", color: string, menuOpens: boolean) => `<!doctype html><html><head><style>
    body { margin: 0; font: 400 16px/24px sans-serif; color: rgb(34, 34, 34); }
    .panel { position: fixed; top: 0; right: 0; width: 520px; height: 100vh; background: #fff; display: none; }
    .panel.open { display: block; }
    .panel p { color: ${color}; margin: 24px; }
  </style></head><body>
    <header ${side === "here" ? 'data-fid-part="header"' : ""}>
      <button id="sources" onclick="document.getElementById('a').classList.add('open')">Sources</button>
      <button id="menu" ${menuOpens ? "onclick=\"document.getElementById('b').classList.add('open')\"" : ""}>Menu</button>
    </header>
    <div class="panel" id="a"><p>Where the numbers come from</p></div>
    <div class="panel" id="b"><p>Every topic</p></div>
  </body></html>`;
  const states: OpenedState[] = [
    { name: "sources", about: "a panel", how: "click", widths: [1280], live: { css: "#sources" }, here: { css: "#sources" }, pages: ["/page"] },
    { name: "menu", about: "a menu", how: "click", widths: [1280], live: { css: "#menu" }, here: { css: "#menu" }, pages: ["/page"] },
  ];
  const measured = async (html: string, side: "live" | "here", options: CollectOptions) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    try {
      const tab = await context.newPage();
      await tab.setContent(html);
      const into = await tab.evaluate(collect, options);
      into.states = await measureStates(tab, { path: "/page", side, width: 1280, collectOptions: options, into, reload: () => tab.setContent(html), refusedSince: () => 0, states });
      return into;
    } finally {
      await context.close();
    }
  };
  const live = await measured(sheet("live", "rgb(84, 85, 91)", true), "live", LIVE);
  expect(live.states!.map((state) => state.opened)).toEqual([true, true]);
  const here = await measured(sheet("here", "rgb(0, 0, 0)", false), "here", HERE);
  const score = scorePage(live, here, types);
  expect(score.mismatches.filter((each) => each.component.startsWith("state:")).map(({ component, kind, live, here }) => ({ component, kind, live, here }))).toEqual([
    { component: "state:sources", kind: "color", live: "rgb(84, 85, 91)", here: "rgb(0, 0, 0)" },
    { component: "state:menu", kind: "missing", live: "Every topic", here: "" },
    { component: "state:menu", kind: "missing", live: "opens", here: "nothing showed" },
  ]);
  // FID-19: a panel far taller than what it holds has no edge gaps to compare, so its layout is as before.
  expect(score.components["state:sources"]!.layout).toEqual([5, 5]);
  expect(score.components["state:menu"]!.presence).toEqual([0, 1]);
  // Waiting out the state that never opens takes most of bun's default five seconds.
}, 20_000);

test("FID-14: a button inside the label that names it is read as that label: its words, its box and its ground", async () => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  try {
    const tab = await context.newPage();
    await tab.setContent(`<!doctype html><html><head><style>
      body { margin: 0; font: 400 32px/40px sans-serif; }
      label { background: rgb(0, 0, 0); color: #fff; }
      label:hover { background: rgb(50, 50, 50); }
      button { border: 0; padding: 0; background: none; color: inherit; }
    </style></head><body><header data-fid-part="header"><h1>What is the <label for="open">Third <span>Amendment<button id="open" type="button" aria-label="Choose an amendment">v</button></span></label>?</h1></header></body></html>`);
    const [control] = await measureInteractions(tab, HERE);
    expect(control).toMatchObject({ text: "Third Amendmentv", hover: ["self backgroundColor → rgb(50, 50, 50)"] });
  } finally {
    await context.close();
  }
});

test("FID-14 and FID-8: one wrong hover color and one missing focus ring are reported, and nothing else", async () => {
  const controls = (side: "live" | "here", hover: string, buttonRing: string) => `<!doctype html><html><head><style>
    body { margin: 0; font: 400 16px/24px sans-serif; }
    header { padding: 16px 40px; }
    a { color: rgb(0, 0, 0); text-decoration: none; }
    a:hover { color: ${hover}; }
    a:focus-visible { outline: 1px dashed rgb(78, 78, 78); outline-offset: 1px; }
    button { border: 0; background: rgb(225, 25, 122); color: #fff; }
    button:hover { background: rgb(199, 21, 107); }
    button:focus-visible { outline: ${buttonRing}; }
  </style></head><body>
    <header ${side === "here" ? 'data-fid-part="header"' : ""}><a href="/economy">Economy</a> <button type="button">Subscribe</button></header>
  </body></html>`;
  const measured = async (html: string, options: CollectOptions) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    try {
      const tab = await context.newPage();
      await tab.setContent(html);
      const into = await tab.evaluate(collect, options);
      into.interactions = await measureInteractions(tab, options);
      return into;
    } finally {
      await context.close();
    }
  };
  const live = await measured(controls("live", "rgb(225, 25, 122)", "1px dashed rgb(0, 0, 0)"), LIVE);
  expect(scorePage(live, await measured(controls("here", "rgb(225, 25, 122)", "1px dashed rgb(0, 0, 0)"), HERE), types).components["shell:header"]!.interaction).toEqual([2, 2]);
  const score = scorePage(live, await measured(controls("here", "rgb(0, 0, 255)", "none"), HERE), types);
  expect(score.mismatches.filter((each) => each.kind === "hover" || each.kind === "focus").map(({ kind, text }) => ({ kind, text }))).toEqual([
    { kind: "hover", text: "Economy" },
    { kind: "focus", text: "Subscribe" },
  ]);
  expect(score.components["shell:header"]!.interaction).toEqual([0, 2]);
});


test("FID-15: a control that says it opens something is listed with the state that covers it, or the entry that leaves it out, or none", async () => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  try {
    const tab = await context.newPage();
    await tab.setContent(`<!doctype html><html><body>
      <header><button aria-haspopup="dialog">Subscribe</button></header>
      <main>
        <button aria-expanded="false">Methodology</button>
        <details><summary>See all</summary><p>More</p></details>
        <button>Plain</button>
        <button aria-expanded="false" style="display: none">Hidden</button>
      </main>
    </body></html>`);
    const listed = await tab.evaluate(listControls, {
      states: [{ name: "header-subscribe", live: { css: "header button[aria-haspopup='dialog']" } }],
      leftOut: [{ name: "methodology", live: { css: "button[aria-expanded]", text: "^Methodology$" } }],
    });
    expect(listed).toEqual([
      { text: "Subscribe", tag: "button", part: "header", covered: "header-subscribe" },
      { text: "Methodology", tag: "button", part: "main", covered: "methodology" },
      { text: "See all", tag: "summary", part: "main", covered: null },
    ]);
  } finally {
    await context.close();
  }
});

test("FID-14: a shadow's empty layers draw nothing, so a shadow written with them is the same change; a real difference still counts", () => {
  const live = ["inside boxShadow → rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0.15) 0px 4px 64px 0px"];
  expect(sameChanges(live, ["inside boxShadow → rgba(0, 0, 0, 0.15) 0px 4px 64px 0px"])).toBe(true);
  expect(sameChanges(live, ["inside boxShadow → rgba(0, 0, 0, 0.3) 0px 4px 64px 0px"])).toBe(false);
  expect(sameChanges(["self boxShadow → rgba(0, 0, 0, 0) 0px 0px 0px 0px"], ["self boxShadow → none"])).toBe(true);
});

test("FID-18, FID-19: inside a block, a ground one side lacks and a gap down that differs are listed, and cost color and layout", async () => {
  const live = await collected(page("live"), LIVE);
  const here = await collected(page("here", { ground: "transparent", under: "40px" }), HERE);
  const score = scorePage(live, here, types);
  expect(score.inner).toEqual([
    { component: "Card", kind: "ground", live: "rgb(247, 247, 243)", here: "transparent", at: "AcardThecard'sline." },
    { component: "Card", kind: "gap", live: "21 px", here: "45 px", at: 'above "The card\'s line."' },
  ]);
  expect(score.mismatches.map(({ component, kind }) => `${component} ${kind}`)).toEqual(["Card background", "Card gap"]);
  // The card's own ground, as seen, is one of three color items (the block's root and its two runs are the others).
  expect(percent(score.components.Card!.color)).toBeLessThan(100);
  expect(percent(score.components.Card!.layout)).toBeLessThan(100);
  // The same card the same on both sides costs nothing.
  const same = scorePage(live, await collected(page("here"), HERE), types);
  expect([percent(same.components.Card!.color), percent(same.components.Card!.layout), same.inner ?? []]).toEqual([100, 100, []]);
});

test("FID-19: white on white is no difference, and a gap with a part between that one side lacks isn't compared", async () => {
  const card = (attributes: string, extra: string) => `<!doctype html><html><body style="margin:0;font:16px/24px sans-serif"><section ${attributes} style="padding:20px"><div style="background:${extra ? "transparent" : "white"}"><p style="margin:0">First line.</p>${extra}<p style="margin:0">Second line.</p></div></section></body></html>`;
  const live = await collected(card('builder-id="builder-c3"', ""), LIVE);
  const here = await collected(card('data-fid-id="builder-c3" data-fid-c="Card"', '<p style="margin:0">Only here.</p>'), HERE);
  const score = scorePage(live, here, new Map([["builder-c3", "Card"]]));
  expect(score.inner ?? []).toEqual([]);
  // Presence counts the part only here; nothing else is reported.
  expect(score.mismatches.map((mismatch) => mismatch.kind)).toEqual(["extra"]);
});
