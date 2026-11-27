import { defineConfig, f, listColumns, type } from "@cms/core";
import { describe, expect, test } from "vitest";
import { listHref, readView, rememberView, writeView, type ListView } from "./view";

const config = defineConfig({ types: [type("tool", { name: f.text(), price: f.number() })], components: [], pages: [] });
const columns = listColumns(config, ["tool"]);
const sortable = (field: string) => ["name", "price", "$updatedAt"].includes(field);

describe("a list's view in its address", () => {
  test("URL-1: the filter, the search, the sort and the page are all in the query, and read back the same", () => {
    const view: ListView = {
      search: "claw hammer",
      sort: { field: "price", direction: "desc" },
      page: 3,
      filter: { match: "any", items: [{ column: "price", op: "between", value: 10, to: 20 }, { column: "$status", op: "anyOf", value: ["draft"] }] },
    };
    const query = writeView(view);
    expect(decodeURIComponent(query)).toBe("?q=claw+hammer&f=price.between:10..20&f=$status.anyOf:draft&match=any&sort=price.desc&page=3");
    expect(readView(query, columns, sortable)).toEqual({ view, dropped: [] });
    // The plain list has no query at all.
    expect(writeView({ search: "", page: 1, filter: { match: "all", items: [] } })).toBe("");
  });

  test("URL-3: an address from before a field was removed opens with what it still can, and names what it left out", () => {
    const { view, dropped } = readView("?f=weight.after:3&f=name.contains:saw&sort=weight", columns, sortable);
    expect(view.filter.items).toEqual([{ column: "name", op: "contains", value: "saw" }]);
    expect(view.sort).toBeUndefined();
    expect(dropped).toEqual(["weight after 3", "sorted by weight"]);
  });

  test("URL-4: the way back to a list is to the view it was left at", () => {
    rememberView("tool", "?q=saw&page=2");
    expect(listHref("/admin", "tool")).toBe("/admin/content/tool?q=saw&page=2");
    expect(listHref("/admin")).toBe("/admin");
  });
});
