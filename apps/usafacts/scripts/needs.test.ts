import { afterAll, beforeAll, expect, test } from "bun:test";
import { createCms, type Cms } from "@cms/core/server";
import { syncSchema } from "@cms/core/sync";
import { createTestDb, instrument, type TestDb } from "@cms/core/testing";
import config from "../cms.config";

// NEEDS-4: the one-round-trip harness on pages built like the catalogue's busiest cases, with the generated schema and
// the catalogue's data needs. Everything here is invented: no content from the export.
let raw: TestDb;
let cms: Cms;
let log: ReturnType<typeof instrument>["log"];
const id = (n: number) => `e${String(n).padStart(31, "0")}`;
const block = (n: number, type: string, props: Record<string, unknown> = {}) => ({ id: `builder-${n}`, type, props });

beforeAll(async () => {
  raw = await createTestDb();
  await syncSchema(raw, config);
  const wrapped = instrument(raw);
  log = wrapped.log;
  cms = createCms({ config, db: wrapped.db });
  const put = async (type: string, n: number, data: Record<string, unknown>) => {
    await cms.create(type, data, { id: id(n) });
    await cms.publish(id(n));
  };
  await put("category", 1, { name: "Weather", url: "/topics/weather" });
  await put("agency", 2, { name: "Rain Office", url: "https://example.org/rain" });
  await put("source", 3, { name: "Gauge survey", agency: id(2) });
  await put("dataset", 4, { pyriteId: "p-1", name: "Rain gauges", lastRetrieved: "2026-01-01", source: id(3), agency: id(2) });
  await put("geo-location", 5, { name: "Cook County, IL", type: "County", slug: "cook" });
  await put("geo-location", 6, { name: "Smallville", type: "City", slug: "smallville" });
  await put("newsletter-configuration", 7, { title: "The rain letter", listKey: "rain", description: "Weekly rain." });
  // The question names its default answer page, which names the question: a reference cycle.
  await put("question", 8, { shortName: "Rain", question: "How much rain?", category: id(1) });
  const answer = (n: number, path: string, geo: number, blocks: unknown[] = []) =>
    put("answer-page", n, { title: `Rain in ${path}`, path, question: id(8), category: id(1), geoLocation: id(geo), indexable: true, datasets: [{ dataset: id(4) }], blocks });
  await answer(10, "/answers/rain/smallville", 6);
  await answer(9, "/answers/rain/cook", 5, [
    block(1, "GeoPickerTitle"),
    block(2, "Table", { tableContent: { rows: [] } }),
    block(3, "InlineNewsletter", { listId: "rain-list", emailList: { listKey: "rain", reference: id(7) } }),
  ]);
  await cms.save(id(8), { shortName: "Rain", question: "How much rain?", category: id(1), defaultAnswerPage: id(9) });
  await cms.publish(id(8));
  await put("guide-page", 11, { title: "Rain guide", path: "/guides/rain", indexable: true, blocks: [block(4, "Answer Card", { answerPage: id(9) }), block(5, "Answer Card", { answerPage: id(10) })] });
  // Syncing the generated schema is slow while verify runs every suite at once.
}, 60_000);
afterAll(() => raw.close());

test("NEEDS-4 and NEEDS-1: the busiest page shape reads in one statement, nested projections and page queries included, and a cycle ends", async () => {
  log.reset();
  const { page } = await cms.fetchPage("/answers/rain/cook");
  expect(log.count).toBe(1);
  const fields = page!.fields as { datasets: { dataset: unknown }[]; geoLocation: unknown; question: unknown };
  // Projections as the catalogue asks, two levels deep: dataset → agency and source.
  expect(fields.datasets[0]!.dataset).toMatchObject({ name: "Rain gauges", lastRetrieved: "2026-01-01", agency: { name: "Rain Office", url: "https://example.org/rain" }, source: { name: "Gauge survey" } });
  expect(fields.geoLocation).toMatchObject({ name: "Cook County, IL", type: "County" });
  // The cycle: the page reads its question, which names this page as its default answer; the projection stops there.
  expect(fields.question).toEqual({ id: id(8), type: "question", question: "How much rain?" });
  // Page-level queries: siblings, the top locations (a county in the list), and the guide with answer cards for this question.
  const queries = page!.queries!;
  const paths = (list: { items: unknown[] } | undefined) => list!.items.map((item) => (item as { path: string }).path);
  expect(paths(queries.siblings)).toEqual(["/answers/rain/cook", "/answers/rain/smallville"]);
  expect(paths(queries.top)).toEqual(["/answers/rain/cook"]);
  expect(queries.parents!.items).toEqual([expect.objectContaining({ title: "Rain guide", path: "/guides/rain", answerBlocks: 2 })]);
  // Blocks read the page's queries, and a reference nested in an object prop is resolved.
  const [picker, table, newsletter] = page!.blocks;
  expect(picker!.props.siblings).toEqual(queries.siblings);
  expect(table!.props.siblings).toEqual(queries.siblings);
  expect((newsletter!.props.emailList as { reference: unknown }).reference).toMatchObject({ title: "The rain letter", description: "Weekly rain." });
});

test("NEEDS-4: projection depth is bounded when the config loads", async () => {
  const { defineConfig, f, type } = await import("@cms/core");
  const deep = Array.from({ length: 8 }, (_unused, index) => type(`n${index}`, { next: f.ref(`n${index + 1}`, { select: {} }) }));
  const chain = (depth: number): Record<string, unknown> => (depth === 0 ? {} : { next: chain(depth - 1) });
  expect(() => defineConfig({ types: [...deep, type("n8", { label: f.text() }), type("root", { first: f.ref("n0", { select: chain(8) as never }) })], maxDepth: 6 })).toThrow("deeper than maxDepth");
});
