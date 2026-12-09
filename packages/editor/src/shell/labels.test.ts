import type { CmsConfig } from "@cms/core";
import { describe, expect, test } from "vitest";
import { describeIssue, fieldProblem, plural } from "./labels";

describe("lists are named in the plural", () => {
  test("a type's label becomes what a list of it is called", () => {
    expect(["Fragment", "Dish", "Category", "Menu section", "Press mention", "Box", "Day", "Page tags", "Seo metadata", "Address"].map(plural)).toEqual([
      "Fragments",
      "Dishes",
      "Categories",
      "Menu sections",
      "Press mentions",
      "Boxes",
      "Days",
      "Page tags",
      "Seo metadata",
      "Addresses",
    ]);
  });
});

describe("a save's problems read as sentences (copy round 4)", () => {
  const config = { components: new Map(), types: new Map() } as unknown as CmsConfig;
  test("a field's label and its problem are one sentence", () => {
    expect(fieldProblem("Name", "is required")).toBe("Name is required.");
    expect(fieldProblem("", "is required")).toBe("is required");
  });
  test("a stored style is named in the Style tab's words, its property as typed", () => {
    const where = (path: string) => describeIssue(config, "page", { path, message: "" }, () => "text").where;
    expect(where("blocks/b1/styles/base/--q")).toBe("Text › Style › Custom CSS › --q");
    expect(where("blocks/b1/styles/md:hover/padding-top")).toBe("Text › Style › Spacing › md › Hover › padding-top");
  });
});
