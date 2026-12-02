import { defineConfig, f, type } from "@cms/core";
import { describe, expect, test } from "vitest";
import { frameHtml, groupNames, navGroups } from "./frame";

const config = (typeGroups?: string[]) =>
  defineConfig({
    types: [
      type("note", { title: f.text() }),
      type("dataset", { name: f.text() }, { group: "Data" }),
      type("author", { name: f.text() }, { group: "Writing" }),
      type("source", { name: f.text() }, { group: "Data" }),
      type("post", { title: f.text() }, { group: "Writing" }),
    ],
    components: [],
    pages: [],
    ...(typeGroups ? { editor: { typeGroups } } : {}),
  });

describe("groups of types", () => {
  test("GROUP-1: a type belongs to the group it declares, the groups come in the config's order, and a type with no group stays with the ungrouped", () => {
    expect(groupNames(config())).toEqual(["Data", "Writing"]);
    expect(groupNames(config(["Writing", "Data"]))).toEqual(["Writing", "Data"]);
    // A group the order leaves out follows those it names.
    expect(groupNames(config(["Writing"]))).toEqual(["Writing", "Data"]);
    const { pages, items, groups } = navGroups(config(["Writing", "Data"]), "/admin");
    expect(pages.items.map((item) => item.label)).toEqual(["All pages"]);
    expect(items.map((item) => item.label)).toEqual(["Assets", "Scheduled", "Redirects", "Notes"]);
    expect(groups.map((group) => [group.name, group.items.map((item) => item.label)])).toEqual([
      ["Writing", ["Authors", "Posts"]],
      ["Data", ["Datasets", "Sources"]],
    ]);
  });

  test("GROUP-1: an order naming a group no type declares is refused", () => {
    expect(() => config(["Writing", "Data", "Video"])).toThrow('Type group "Video" is listed in editor.typeGroups, but no type declares it.');
  });

  test("GROUP-2: the frame drawn before the editor loads has the same headings, each row one line", () => {
    const html = frameHtml(config(["Writing", "Data"]), "/admin", "/admin/content/post");
    expect([...html.matchAll(/data-nav-group="([^"]+)"/g)].map((match) => match[1])).toEqual(["$pages", "Writing", "Data"]);
    expect(html).toMatch(/aria-current="page"><svg[^]*?<span class="cms-truncate">Posts<\/span><\/a>/);
  });
});
