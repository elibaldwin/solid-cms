import { defineConfig, fragmentType, region } from "@cms/core";
import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { expect, test } from "vitest";
import type { EditorApi, EntrySummary } from "../api";
import { RefPicker } from "./RefPicker";

const config = defineConfig({ types: [fragmentType()], layout: { regions: { header: region({ label: "Site header" }) } } });
const found: EntrySummary[] = [
  { id: "region-header", type: "fragment", label: "Site header", published: true },
  { id: "promo", type: "fragment", label: "Promo", published: true },
];
const api = { searchEntries: async () => found } as unknown as EditorApi;

test("LAYOUT-1: a fragment picker never offers a layout region's fragment as content", async () => {
  const root = document.createElement("div");
  document.body.append(root);
  const dispose = render(() => <RefPicker config={config} api={api} label="Fragment" types={["fragment"]} many={false} value={[]} onChange={() => {}} />, root);
  root.querySelector("button")!.click();
  for (let tick = 0; tick < 10; tick++) {
    await Promise.resolve();
    flush();
  }
  expect([...root.querySelectorAll('[role="option"] .cms-ref-label')].map((option) => option.textContent)).toEqual(["Promo"]);
  dispose();
});
