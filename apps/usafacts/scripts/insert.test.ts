import { expect, test } from "bun:test";
import { CSS_GG_ICONS } from "@cms/import-builder";
import * as lucide from "@cms/ui/icons";
import config from "../cms.config";
import { builderIconNames } from "../src/schema/icons";

const groups = config.editor.insert ?? [];
const LIVE = ["Charts", "Layout", "Navigation", "Content", "Newsletter"];

test("INSERT-1: the live menu's groups come first in its order, every component a page can hold is in one group, and Imported is gone", () => {
  expect(groups.map((group) => group.name)).toEqual([...LIVE, "Not in the live menu", "Hidden in Builder", "Builder", "Not registered"]);
  // The live menu's own order, as its registry lists them.
  expect(groups[0]!.components?.slice(0, 4)).toEqual(["Datawrapper", "Flourish", "FlourishLive", "Flourish Embed"]);
  expect(groups.find((group) => group.name === "Content")!.components?.slice(0, 2)).toEqual(["RichText", "UpdatedDate"]);
  // Live's menu says "AnswerCard" for the component registered as "Answer Card": matched ignoring case and spaces.
  expect(groups.find((group) => group.name === "Navigation")!.components?.[0]).toBe("Answer Card");
  const listed = groups.flatMap((group) => group.components ?? []);
  const blocks = [...config.components.values()].filter((def) => def.name !== "Fragment" && def.group !== "Site");
  expect(blocks.map((def) => def.name).filter((name) => !listed.includes(name))).toEqual([]);
  expect(blocks.filter((def) => def.group === "Imported")).toEqual([]);
  // What a component declares agrees with where it is offered.
  for (const group of groups) for (const name of group.components ?? []) if (name !== "RawHtml") expect([name, config.components.get(name)!.group]).toEqual([name, group.name]);
});

test("INSERT-4: Content, Layout, Charts and Navigation start open; Newsletter and the groups the live menu doesn't have start folded", () => {
  expect(Object.fromEntries(groups.map((group) => [group.name, group.folded ?? false]))).toEqual({
    Charts: false,
    Layout: false,
    Navigation: false,
    Content: false,
    Newsletter: true,
    "Not in the live menu": true,
    "Hidden in Builder": true,
    Builder: true,
    "Not registered": true,
  });
});

test("INSERT-2: every css.gg name maps to an icon the editor's set has, and each component has the one for the name live gave it", () => {
  const icons = lucide as unknown as Record<string, unknown>;
  expect(Object.entries(CSS_GG_ICONS).filter(([, name]) => !icons[name])).toEqual([]);
  expect(Object.keys(builderIconNames)).toHaveLength(110);
  for (const [component, name] of Object.entries(builderIconNames)) expect([component, config.components.get(component)?.icon as unknown]).toEqual([component, icons[CSS_GG_ICONS[name]!]]);
});
