import { defineConfig, f, page, type ComponentDef } from "@cms/core";
import { expect, test } from "bun:test";
import { audit, auditText, type AuditInput } from "./audit";

const def = <Name extends string>(name: Name, props: Record<string, ReturnType<typeof f.text>> | object = {}, more: Partial<ComponentDef<Name, never, never, null>> = {}) =>
  ({ name, mode: "static", props, slots: {}, impl: null, ...more }) as unknown as ComponentDef<Name, never, never, null>;
const card = def("Card", { tone: f.select(["calm", "loud"]), size: f.text(), photo: f.image() });
const retired = def("Retired", {}, { offer: false });
const shiny = def("Shiny");
const limited = def("Limited");
const config = defineConfig({
  pages: [page("story", { route: "/*path", fields: { title: f.text(), mood: f.text() }, allow: [card, retired, shiny, limited] })],
  components: [card, retired, shiny, limited],
});

const input: AuditInput = {
  registry: [
    { name: "Card", inputs: [{ name: "tone", type: "string", enum: ["calm", "loud", "quiet"] }, { name: "size", type: "number" }, { name: "photo", type: "file" }] },
    { name: "Retired", hideFromInsertMenu: true },
    { name: "Limited", models: ["elsewhere"] },
    { name: "Gone" },
  ],
  models: [{ id: "m1", name: "story", kind: "page", fields: [{ name: "mood", type: "text", enum: ["up", "down"] }] }],
  config,
  mapping: { models: { story: "story" }, components: {}, renamed: {} },
  analysis: { undeclared: { story: { oldKey: 3, title: 9 } }, undeclaredOptions: { Card: { legacyBit: 2 } } },
  facts: { blocks: { Card: 4 }, values: { "Card.tone": { calm: 3, whisper: 1 } } },
  reads: (key) => key === "oldKey",
};

test("AUDIT-1: inputs whose kind or choices differ, stored values outside choices, undeclared keys, offers by page type and unused components", () => {
  const report = audit(input);
  expect(report.differences.map((difference) => difference.id).sort()).toEqual(
    [
      "choices:Card.tone",
      "input:Card.size",
      "input:story.mood",
      "offer:story:+Limited",
      "offer:story:+Shiny",
      "offer:story:-Gone",
      "undeclared:Card.legacyBit",
      "undeclared:story.oldKey",
      "unused:Limited",
      "unused:Retired",
      "unused:Shiny",
      "value:Card.tone=whisper",
    ].sort(),
  );
  const text = Object.fromEntries(report.differences.map((difference) => [difference.id, difference.text]));
  expect(text["choices:Card.tone"]).toBe('Card.tone: Builder\'s "quiet" missing here');
  expect(text["value:Card.tone=whisper"]).toBe('Card.tone holds "whisper", not one of its choices, 1 time');
  expect(text["undeclared:story.oldKey"]).toBe("story.oldKey: 3 entries fill it, dropped; the site's code names it");
  expect(text["undeclared:Card.legacyBit"]).toBe("Card.legacyBit: 2 blocks fill it, dropped; nothing in the site reads it");
  expect(text["input:story.mood"]).toContain("Builder's text with choices would be select or multiSelect");
  // Without what the database holds, values and unused components aren't compared.
  expect(audit({ ...input, facts: undefined }).differences.some((difference) => difference.kind === "value" || difference.kind === "unused")).toBe(false);
});

test("AUDIT-2: a difference the config accepts carries its reason, by id or pattern; the rest are counted, and an accept that matches nothing is said", () => {
  const report = audit({ ...input, accept: { "unused:*": "not used yet", "offer:story:+Shiny": "new here", "choices:Nothing": "stale" } });
  expect(report.accepted).toBe(4);
  expect(report.notAccepted).toBe(report.differences.length - 4);
  expect(report.differences.find((difference) => difference.id === "offer:story:+Shiny")?.accepted).toBe("new here");
  expect(report.unusedAccepts).toEqual(["choices:Nothing"]);
  const text = auditText(report);
  expect(text).toContain(`${report.differences.length} differences: ${report.notAccepted} not accepted, 4 accepted in import.config.ts.`);
  expect(text).toContain("- `unused:Shiny` Shiny: no block in the content uses it. Accepted: not used yet");
  expect(text).toContain("## Accepts that match nothing\n\n- `choices:Nothing`");
});

test("AUDIT-1: entries a load refused are differences, as their values never reach the database; Builder's Symbol is the fragments Insert offers", () => {
  const report = audit({ ...input, registry: [...input.registry, { name: "Symbol" }], refused: { story: 12, note: 0 } });
  const ids = report.differences.map((difference) => difference.id);
  expect(report.differences.find((difference) => difference.id === "refused:story")).toMatchObject({ kind: "refused", count: 12 });
  expect(ids).not.toContain("refused:note");
  expect(ids.filter((id) => id.includes("Symbol"))).toEqual([]);
});
