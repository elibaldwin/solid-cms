import { PAGE_TYPE_COLUMN, USES_COLUMN, defineConfig, f, listColumns, page, type } from "@cms/core";
import { expect, test } from "vitest";
import type { EditorApi } from "../api";
import { describe as words, type FilterContext } from "./FilterBar";

const config = defineConfig({
  types: [type("tool", { name: f.text(), size: f.select(["small", "large"]) })],
  pages: [page("basic", { route: "/*path", allow: [], label: "Basic page", fields: { title: f.text() } }), page("article", { route: "/a/*path", allow: [], label: "Article page", fields: { title: f.text() } })],
});
const api = { summarizeEntries: async (ids: string[]) => ids.map((id) => ({ id, type: "tool", label: id === "t1" ? "Hammer" : "Saw", published: true })) } as unknown as EditorApi;
const tools: FilterContext = { config, api, columns: listColumns(config, ["tool"]), pages: false };
const pages: FilterContext = { config, api, columns: listColumns(config, ["basic", "article"], { pages: true }), pages: true };

test("SMALL-8: a condition with one value reads is, with several is any of", async () => {
  expect(words(pages, { column: PAGE_TYPE_COLUMN, op: "anyOf", value: ["basic"] })).toBe("Page type is Basic page");
  expect(words(pages, { column: PAGE_TYPE_COLUMN, op: "anyOf", value: ["basic", "article"] })).toBe("Page type is any of: Basic page, Article page");
  expect(words(tools, { column: "size", op: "anyOf", value: ["small"] })).toBe("Size is small");
  words(tools, { column: USES_COLUMN, op: "anyOf", value: ["t1", "t2"] });
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(words(tools, { column: USES_COLUMN, op: "anyOf", value: ["t1"] })).toBe("References Hammer");
  expect(words(tools, { column: USES_COLUMN, op: "anyOf", value: ["t1", "t2"] })).toBe("References any of: Hammer, Saw");
});
