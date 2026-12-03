import { expect, test } from "bun:test";
import { defineConfig } from "../config/define";
import { page } from "../schema/config";
import type { Block } from "../schema/blocks";
import { f, type RichTextDoc } from "../schema/fields";
import { type } from "../schema/types";
import { comp } from "../test/fixture";
import { diffEntry, wordDiff, type Change } from "./diff";

const rich = (...paragraphs: string[]): RichTextDoc => ({ type: "doc", content: paragraphs.map((text) => ({ type: "paragraph", content: [{ type: "text", text }] })) });
const config = defineConfig({
  types: [type("dataset", { name: f.text(), rows: f.number(), source: f.ref("source", { select: { name: true } }), live: f.boolean(), updated: f.datetime(), day: f.date() }), type("source", { name: f.text() })],
  pages: [page("landing", { route: "/*path", fields: { title: f.text(), path: f.text(), theme: f.select(["light", "dark"], { labels: { light: "Light", dark: "Dark" } }) }, allow: ["Hero", "Text", "Columns"] })],
  components: [
    comp("Hero", { heading: f.text(), picture: f.image(), align: f.select(["start", "center"], { labels: { start: "Left", center: "Centered" } }) }),
    comp("Text", { body: f.richText() }),
    comp("Columns", {}, { left: {}, right: {} }),
  ],
});
const page1: { title: string; path: string; theme: string; blocks: Block[] } = {
  title: "Prices",
  path: "/prices",
  theme: "light",
  blocks: [
    { id: "hero-9f3", type: "Hero", props: { heading: "What things cost", picture: { asset: "asset-a", alt: "A shop" }, align: "start" } },
    { id: "text-1c2", type: "Text", props: { body: rich("Prices rose in March.") } },
    { id: "text-7aa", type: "Text", props: { body: rich("Rent stayed the same.") } },
    { id: "cols-311", type: "Columns", props: {}, slots: { left: [{ id: "text-c1", type: "Text", props: { body: rich("Left words") } }], right: [] } },
  ],
};

test("DIFF-1: a draft's changes are listed in words: each block added, removed, moved or changed by its name and place, and the page's own fields", () => {
  const draft = structuredClone(page1);
  draft.title = "What prices did";
  draft.theme = "dark";
  const [hero, first, second, columns] = draft.blocks;
  hero!.props = { heading: "What things cost now", picture: { asset: "asset-b", alt: "A shop" }, align: "center" };
  draft.blocks = [
    { id: "text-new", type: "Text", props: { body: rich("A new opening.") } },
    hero!,
    second!,
    first!,
    { ...columns!, slots: { left: [], right: columns!.slots!.left! } },
  ];
  const changes = diffEntry(config, "landing", page1, draft);
  expect(changes).toEqual<Change[]>([
    { kind: "field", path: "title", label: "Title", change: { kind: "text", parts: [{ op: "out", text: "Prices" }, { op: "in", text: "What prices did" }] } },
    { kind: "field", path: "theme", label: "Theme", change: { kind: "value", before: "Light", after: "Dark" } },
    { kind: "added", block: "text-new", name: "Text “A new opening.”", where: "1st on the page" },
    {
      kind: "changed",
      block: "hero-9f3",
      name: "Hero “What things cost now”",
      where: "2nd on the page",
      fields: [
        { path: "heading", label: "Heading", change: { kind: "text", parts: [{ op: "same", text: "What things cost" }, { op: "in", text: " now" }] } },
        { path: "picture", label: "Picture", change: { kind: "image", before: { asset: "asset-a" }, after: { asset: "asset-b" } } },
        { path: "align", label: "Align", change: { kind: "value", before: "Left", after: "Centered" } },
      ],
    },
    { kind: "moved", block: "text-7aa", name: "Text “Rent stayed the same.”", from: "after Text “Prices rose in March.”", where: "after Hero “What things cost now”" },
    { kind: "moved", block: "text-c1", name: "Text “Left words”", from: "first in Columns, Left", where: "first in Columns, Right" },
  ]);
  // No id is ever said in words, and nothing is told as JSON.
  const words = JSON.stringify(changes.map((change) => ({ ...change, block: undefined })));
  expect(words).not.toMatch(/hero-9f3|text-1c2|text-c1|text-new|text-7aa|[{]\\?"type/);

  const removed = diffEntry(config, "landing", page1, { ...page1, blocks: page1.blocks.filter((block) => block.id !== "text-1c2") });
  expect(removed).toEqual([{ kind: "removed", block: "text-1c2", name: "Text “Prices rose in March.”", where: "2nd on the page" }]);
  expect(diffEntry(config, "landing", page1, structuredClone(page1))).toEqual([]);
});

test("DIFF-1: text shows the words taken out and put in, a word at a time", () => {
  expect(wordDiff("Prices rose in March", "Prices fell in April")).toEqual([
    { op: "same", text: "Prices " },
    { op: "out", text: "rose" },
    { op: "in", text: "fell" },
    { op: "same", text: " in " },
    { op: "out", text: "March" },
    { op: "in", text: "April" },
  ]);
  const body = diffEntry(config, "landing", page1, { ...page1, blocks: [page1.blocks[0], { ...page1.blocks[1]!, props: { body: rich("Prices rose sharply in March.") } }, ...page1.blocks.slice(2)] as Block[] });
  expect(body).toEqual([
    { kind: "changed", block: "text-1c2", name: "Text “Prices rose sharply in March.”", where: "2nd on the page", fields: [{ path: "body", label: "Body", change: { kind: "text", parts: [{ op: "same", text: "Prices rose " }, { op: "in", text: "sharply " }, { op: "same", text: "in March." }] } }] },
  ]);
});

test("DIFF-5: an entry with no page is told as each field's old value and new value", () => {
  const before = { name: "Consumer prices", rows: 120, source: "source-bls", live: false };
  const after = { name: "Consumer prices, monthly", rows: 132, source: "source-fed", live: true };
  expect(diffEntry(config, "dataset", before, after)).toEqual([
    { kind: "field", path: "name", label: "Name", change: { kind: "text", parts: [{ op: "same", text: "Consumer prices" }, { op: "in", text: ", monthly" }] } },
    { kind: "field", path: "rows", label: "Rows", change: { kind: "value", before: "120", after: "132" } },
    { kind: "field", path: "source", label: "Source", change: { kind: "entries", before: ["source-bls"], after: ["source-fed"] } },
    { kind: "field", path: "live", label: "Live", change: { kind: "value", before: "No", after: "Yes" } },
  ]);
  // TZ-1: dates are marked as dates, for the editor to write in its reader's time.
  expect(diffEntry(config, "dataset", { ...before, updated: "2026-11-25T08:00:00+00:00", day: "2025-04-02" }, { ...before, updated: "2025-04-03T17:00:00.000Z", day: "2025-04-03" })).toEqual([
    { kind: "field", path: "updated", label: "Updated", change: { kind: "value", when: "datetime", before: "2026-11-25T08:00:00+00:00", after: "2025-04-03T17:00:00.000Z" } },
    { kind: "field", path: "day", label: "Day", change: { kind: "value", when: "date", before: "2025-04-02", after: "2025-04-03" } },
  ]);
});
