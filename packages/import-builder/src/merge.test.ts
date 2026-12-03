import { expect, test } from "bun:test";
import type { IndexEntry } from "./analyze";
import type { BuilderEntry } from "./builder";
import { planMerges } from "./merge";

const place = (id: string, createdDate: number, data: Record<string, unknown>): BuilderEntry => ({ id, createdDate, data }) as BuilderEntry;
const places = [
  place("reef-a", 1, { type: "Metro", slug: "reef-bay", name: "Reef Bay-Coral Town Metro", displayName: "Reef Bay" }),
  place("reef-b", 2, { type: "Metro", slug: "reef-bay", name: "Reef Bay-Kelp Point Metro", displayName: "Reef Bay", alternateNames: ["Kelp Point"] }),
  place("tide-a", 1, { type: "Metro", slug: "tide-cove", name: "Tide Cove Metro" }),
  place("tide-b", 5, { type: "Metro", slug: "tide-cove", name: "Tide Cove Area" }),
  place("tide-state", 1, { type: "State", slug: "tide-cove", name: "Tide Cove" }),
  place("lone", 1, { type: "Metro", name: "Lone area" }),
  place("kept-lone", 1, { type: "Metro", name: "Kept area" }),
  place("county", 1, { type: "County", name: "Shell County" }),
];
const answer = (id: string, to: string, published = true): IndexEntry => ({ id, model: "answer-page", refs: [to], ...(published ? { published: true } : {}) });
const index: IndexEntry[] = [answer("q1", "reef-a"), answer("q2", "reef-b"), answer("q3", "reef-b"), answer("q4", "reef-a", false), answer("q5", "kept-lone", false)];
const options = {
  merge: { "geo-location": { key: (geo: Record<string, unknown>) => (typeof geo.slug === "string" ? `${String(geo.type)} ${geo.slug}` : undefined), alternate: "alternateNames", names: (geo: Record<string, unknown>) => [geo.name, geo.displayName, ...((geo.alternateNames as string[] | undefined) ?? [])] } },
  dropUnreferenced: { "geo-location": (geo: Record<string, unknown>) => geo.type === "Metro" && geo.slug === undefined },
};

test("IMP-7: of places with one kind and slug, the one most published entries use is kept, the others point at it and give it their names", async () => {
  const plan = await planMerges(index, async function* () {
    yield* places;
  }, options);
  // Two published answers use reef-b, one reef-a (a draft's doesn't count); none uses either tide entry, so the later one.
  expect([...plan.into]).toEqual([["reef-a", "reef-b"], ["tide-a", "tide-b"]]);
  expect(plan.names.get("reef-b")).toEqual(["Reef Bay-Coral Town Metro"]);
  expect(plan.names.get("tide-b")).toEqual(["Tide Cove Metro"]);
  expect(plan.merges).toEqual([
    { model: "geo-location", kept: "reef-b", left: ["reef-a"], moved: 1 },
    { model: "geo-location", kept: "tide-b", left: ["tide-a"], moved: 0 },
  ]);
  // The same on every run.
  expect(await planMerges(index, async function* () {
    yield* [...places].reverse();
  }, options)).toEqual(plan);
});

test("IMP-8: a place the rule names is left out only when nothing in the export refers to it, published or draft", async () => {
  const plan = await planMerges(index, async function* () {
    yield* places;
  }, options);
  expect([...plan.dropped]).toEqual(["lone"]);
});
