import { defineConfig, f, fragmentType, type } from "@cms/core";
import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { expect, test } from "vitest";
import type { EditorApi, EntrySummary } from "../api";
import { EnvProvider, type EditorEnv } from "../shell/env";
import { RefPicker } from "./RefPicker";

const settle = async () => {
  for (let tick = 0; tick < 10; tick++) {
    await Promise.resolve();
    flush();
  }
};

test("ED-2 and CHOOSE-4: a chosen entry shows its name, its type and second line, and its type's icon or nothing; never an empty box", async () => {
  const icon = [["circle", { cx: 12, cy: 12, r: 10 }]] as const;
  const typed = defineConfig({ types: [fragmentType(), type("dish", { name: f.text() }, { icon }), type("note", { name: f.text() })] });
  const chosen: EntrySummary[] = [
    { id: "promo", type: "fragment", label: "Promo", published: true },
    { id: "chowder", type: "dish", label: "Chowder", detail: "Soup of the day", published: true },
    { id: "memo", type: "note", label: "Memo", published: true },
  ];
  // The chosen entries are looked up by id.
  const api = { summarizeEntries: async (ids: string[]) => chosen.filter((entry) => ids.includes(entry.id)) } as unknown as EditorApi;
  const env = { config: typed, api, basePath: "/admin", router: { link: (to: string) => ({ href: to, onClick: () => {} }) }, preference: () => undefined, setPreference: () => {} } as unknown as EditorEnv;
  const root = document.createElement("div");
  document.body.append(root);
  const dispose = render(
    () => (
      <EnvProvider value={env}>
        <RefPicker config={typed} api={api} label="Things" types={["fragment", "dish", "note"]} many value={["promo", "chowder", "memo"]} onChange={() => {}} />
      </EnvProvider>
    ),
    root,
  );
  await settle();
  const items = [...root.querySelectorAll(".cms-ref-item")];
  expect(items.map((item) => item.querySelector(".cms-ref-label")?.textContent)).toEqual(["Promo", "Chowder", "Memo"]);
  expect(items[1]!.querySelector(".cms-ref-detail")?.textContent).toBe("Dish · Soup of the day");
  expect(root.querySelectorAll(".cms-ref-thumb")).toHaveLength(0);
  // The fragment's default icon, the dish's own, and none for a type that declares none.
  expect(items.map((item) => item.querySelectorAll("svg.cms-ref-icon").length)).toEqual([1, 1, 0]);
  expect(items[1]!.querySelector("svg.cms-ref-icon circle")).not.toBeNull();
  // Each opens where it is edited.
  expect(items.map((item) => item.querySelector("a")?.getAttribute("href"))).toEqual(["/admin/fragments/promo", "/admin/content/dish/chowder", "/admin/content/note/memo"]);
  dispose();
});
