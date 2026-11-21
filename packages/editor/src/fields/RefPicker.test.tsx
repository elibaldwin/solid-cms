import { defineConfig, f, fragmentType, region, type } from "@cms/core";
import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { expect, test } from "vitest";
import type { EditorApi, EntrySummary } from "../api";
import { RefPicker } from "./RefPicker";

const config = defineConfig({ types: [fragmentType()], layout: { regions: { header: region({ label: "Site header", blocks: {} }) } } });
const found: EntrySummary[] = [
  { id: "region-header", type: "fragment", label: "Site header", published: true },
  { id: "promo", type: "fragment", label: "Promo", published: true },
];
const api = { searchEntries: async () => found } as unknown as EditorApi;

const settle = async () => {
  for (let tick = 0; tick < 10; tick++) {
    await Promise.resolve();
    flush();
  }
};

test("LAYOUT-1: a fragment picker never offers a layout region's fragment as content", async () => {
  const root = document.createElement("div");
  document.body.append(root);
  const dispose = render(() => <RefPicker config={config} api={api} label="Fragment" types={["fragment"]} many={false} value={[]} onChange={() => {}} />, root);
  root.querySelector("button")!.click();
  await settle();
  expect([...root.querySelectorAll('[role="option"] .cms-ref-label')].map((option) => option.textContent)).toEqual(["Promo"]);
  dispose();
});

test("ED-2: a chosen entry with no image shows its type's icon, or nothing; never an empty box", async () => {
  const icon = [["circle", { cx: 12, cy: 12, r: 10 }]] as const;
  const typed = defineConfig({ types: [fragmentType(), type("dish", { name: f.text() }, { icon }), type("note", { name: f.text() })] });
  const chosen: EntrySummary[] = [
    { id: "promo", type: "fragment", label: "Promo", published: true },
    { id: "chowder", type: "dish", label: "Chowder", published: true },
    { id: "memo", type: "note", label: "Memo", published: true },
  ];
  // A search that stops before the chosen entries: they are looked up by id instead.
  const byId = { searchEntries: async () => [], summarizeEntries: async (ids: string[]) => chosen.filter((entry) => ids.includes(entry.id)) } as unknown as EditorApi;
  const root = document.createElement("div");
  document.body.append(root);
  const dispose = render(() => <RefPicker config={typed} api={byId} label="Things" types={["fragment", "dish", "note"]} many value={["promo", "chowder", "memo"]} onChange={() => {}} />, root);
  await settle();
  const items = [...root.querySelectorAll(".cms-ref-item")];
  expect(items.map((item) => item.querySelector(".cms-ref-label")?.textContent)).toEqual(["Promo", "Chowder", "Memo"]);
  expect(root.querySelectorAll(".cms-ref-thumb")).toHaveLength(0);
  // The fragment's default icon, the dish's own, and none for a type that declares none.
  expect(items.map((item) => item.querySelectorAll("svg.cms-ref-icon").length)).toEqual([1, 1, 0]);
  expect(items[1]!.querySelector("svg.cms-ref-icon circle")).not.toBeNull();
  dispose();
});
